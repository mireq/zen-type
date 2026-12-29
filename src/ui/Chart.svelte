<script lang="ts" module>
	import type uPlot from 'uplot';

	export type ChartOptions = (library: typeof uPlot, color: (variable: string) => string, font: string) => Omit<uPlot.Options, 'width' | 'height'>;

	export function axis(color: (variable: string) => string, font: string, extra: uPlot.Axis = {}): uPlot.Axis {
		return { font, labelFont: font, stroke: color('--color-ink'), grid: { stroke: color('--color-rule'), width: 1 }, ticks: { stroke: color('--color-rule'), width: 1, size: 6 }, ...extra };
	}

	export function speedFill(primary: string) {
		return ({ ctx, bbox }: uPlot) => {
			const gradient = ctx.createLinearGradient(0, bbox.top, 0, bbox.top + bbox.height);
			gradient.addColorStop(0, `rgb(from ${primary} r g b / 28%)`);
			gradient.addColorStop(1, `rgb(from ${primary} r g b / 0%)`);
			return gradient;
		};
	}

	/** Value scale that starts at 0, so small changes do not look like big swings. */
	export function fromZero(library: typeof uPlot): uPlot.Scale {
		// An empty or all-zero series has no useful max; 1 keeps the axis small instead of uPlot's 0 to 100.
		return { range: (_chart, _min, max) => library.rangeNum(0, max > 0 ? max : 1, 0.1, true) };
	}

	/** Chart and table value; `·` marks a gap. */
	export const round = (value: number | null | undefined): string => value === null || value === undefined ? '·' : String(Math.round(value));
</script>

<script lang="ts">
	import { loadUplot } from './lazy.ts';

	const HEIGHT = 260;
	// Below this width axis titles take too much of the plot, so a legend above names the series instead.
	const COMPACT_WIDTH = 480;
	// The canvas is a picture for sighted users; the table under each chart is its text alternative (U12.6).
	let { data, options, label, legend = false }: { data: uPlot.AlignedData; options: ChartOptions; label: string; legend?: boolean } = $props();
	let host: HTMLDivElement;
	let anchor: HTMLSpanElement;
	let tip: HTMLDivElement;
	let chart: uPlot | undefined;
	let failed = $state(false);
	// Set once the width crosses COMPACT_WIDTH after the first build; the chart rebuilds with or without axis titles.
	let compactWidth = $state<boolean>();
	let legendItems = $state.raw<{ label: string; color: string; line: boolean }[]>([]);
	const id = $props.id();
	// Each chart anchors its own tooltip; anchor names are global to the page.
	const anchorName = `--chart-tip-${id}`;
	let tipContent = $state.raw<{ title: string; rows: { label: string; value: string; color: string }[] }>();

	/** A series option is a value or a callback once uPlot has set it up. */
	function resolve(option: unknown, chart: uPlot, ...rest: unknown[]): string {
		return typeof option === 'function' ? String(option(chart, ...rest)) : String(option ?? '');
	}

	function hideTip() {
		tip.hidePopover();
		tipContent = undefined;
	}

	/** Tooltip over the highest point at the hovered index, with every shown series that has a value there. */
	function showTip(chart: uPlot) {
		const index = chart.cursor.idx;
		if (index === null || index === undefined) return hideTip();
		const points = chart.series.slice(1).flatMap((series, offset) => {
			const seriesIndex = offset + 1;
			const value = chart.data[seriesIndex]![index];
			if (value === null || value === undefined || series.show === false) return [];
			return [{ label: resolve(series.label, chart), value: resolve(series.value, chart, value, seriesIndex, index), color: resolve(series.stroke, chart, seriesIndex), top: chart.valToPos(value, series.scale ?? 'y') }];
		});
		if (!points.length) return hideTip();
		const x = chart.data[0][index]!;
		const plot = chart.over.getBoundingClientRect();
		const box = host.getBoundingClientRect();
		anchor.style.left = `${plot.left - box.left + chart.valToPos(x, 'x')}px`;
		anchor.style.top = `${plot.top - box.top + Math.min(...points.map(point => point.top))}px`;
		tipContent = { title: resolve(chart.series[0]!.value, chart, x, 0, index), rows: points };
		if (!tip.matches(':popover-open')) tip.showPopover();
	}

	/** Canvas cannot paint `var()` or `light-dark()`, so resolve the token through the host's computed color. */
	function color(variable: string): string {
		const previous = host.style.color;
		host.style.color = `var(${variable})`;
		const resolved = getComputedStyle(host).color;
		host.style.color = previous;
		return resolved;
	}

	/** uPlot follows only mouse events, so a touch moves its cursor here; the tip then stays until a tap outside the chart. */
	function touchCursor(event: PointerEvent) {
		if (event.pointerType === 'mouse' || !chart) return;
		const plot = chart.over.getBoundingClientRect();
		chart.setCursor({ left: event.clientX - plot.left, top: event.clientY - plot.top });
	}

	$effect(() => {
		const shown = data;
		const build = options;
		const compact = compactWidth ?? host.clientWidth < COMPACT_WIDTH;
		let observer: ResizeObserver | undefined;
		let disposed = false;
		failed = false;
		loadUplot().then(library => {
			if (disposed) return;
			const { fontSize, fontFamily } = getComputedStyle(host);
			// No uPlot legend: its series toggles and hover values clutter the chart; axis labels or the compact legend name the series.
			const built = build(library, color, `${fontSize} ${fontFamily}`);
			const hooks = { ...built.hooks, setCursor: [...built.hooks?.setCursor ?? [], showTip] };
			if (compact && built.axes) built.axes = built.axes.map(({ label: _label, ...axis }) => axis);
			// A series without a line width draws points only in these charts.
			legendItems = legend || compact ? built.series.slice(1).map(series => ({ label: String(series.label ?? ''), color: String(series.stroke ?? ''), line: series.width !== undefined })) : [];
			chart = new library({ legend: { show: false }, ...built, hooks, width: host.clientWidth, height: HEIGHT }, shown, host);
			observer = new ResizeObserver(() => {
				const nextCompact = host.clientWidth < COMPACT_WIDTH;
				if (nextCompact !== compact) compactWidth = nextCompact;
				else chart?.setSize({ width: host.clientWidth, height: HEIGHT });
			});
			observer.observe(host);
		}, (error: unknown) => {
			console.error(error);
			failed = true;
		});
		return () => {
			disposed = true;
			observer?.disconnect();
			chart?.destroy();
			chart = undefined;
			hideTip();
		};
	});
</script>

<svelte:document onpointerdown={(event) => { if (!host.contains(event.target as Node)) chart?.setCursor({ left: -10, top: -10 }); }} />

<div class="chart" bind:this={host} role="img" aria-label={label} onpointerdown={touchCursor} onpointermove={touchCursor} onpointerleave={(event) => { if (event.pointerType === 'mouse') hideTip(); }}>
	{#if legendItems.length}
		<div class="chart__legend" aria-hidden="true">
			{#each legendItems as item (item.label)}
				<span class={['chart__legend-item', item.line && 'chart__legend-item--line']} style:--swatch={item.color}>{item.label}</span>
			{/each}
		</div>
	{/if}
	{#if failed}<p class="chart__failed">The chart could not load. Check the connection and reload the page.</p>{/if}
	<span class="chart__anchor" bind:this={anchor} style:anchor-name={anchorName}></span>
	<!-- Same top-layer tooltip as the activity bar; hidden from screen readers, which read the table under the chart. -->
	<div class="tip" popover="manual" aria-hidden="true" bind:this={tip} style:position-anchor={anchorName}>
		{#if tipContent}
			<strong class="tip__title">{tipContent.title}</strong>
			<dl>
				{#each tipContent.rows as row (row.label)}
					<dt><span class="tip__swatch" style:background={row.color}></span>{row.label}</dt><dd>{row.value}</dd>
				{/each}
			</dl>
		{/if}
	</div>
</div>
