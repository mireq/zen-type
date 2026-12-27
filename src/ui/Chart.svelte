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
	// The canvas is a picture for sighted users; the table under each chart is its text alternative (U12.6).
	let { data, options, label }: { data: uPlot.AlignedData; options: ChartOptions; label: string } = $props();
	let host: HTMLDivElement;
	let anchor: HTMLSpanElement;
	let tip: HTMLDivElement;
	let failed = $state(false);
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

	$effect(() => {
		const shown = data;
		const build = options;
		let chart: uPlot | undefined;
		let observer: ResizeObserver | undefined;
		let disposed = false;
		failed = false;
		loadUplot().then(library => {
			if (disposed) return;
			const { fontSize, fontFamily } = getComputedStyle(host);
			// No legend: its series toggles and hover values clutter the chart; axis labels name the series.
			const built = build(library, color, `${fontSize} ${fontFamily}`);
			const hooks = { ...built.hooks, setCursor: [...built.hooks?.setCursor ?? [], showTip] };
			chart = new library({ legend: { show: false }, ...built, hooks, width: host.clientWidth, height: HEIGHT }, shown, host);
			observer = new ResizeObserver(() => chart?.setSize({ width: host.clientWidth, height: HEIGHT }));
			observer.observe(host);
		}, (error: unknown) => {
			console.error(error);
			failed = true;
		});
		return () => {
			disposed = true;
			observer?.disconnect();
			chart?.destroy();
			hideTip();
		};
	});
</script>

<div class="chart" bind:this={host} role="img" aria-label={label} onpointerleave={hideTip}>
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
