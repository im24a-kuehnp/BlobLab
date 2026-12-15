import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

const CHART_HEIGHT = 200;

/** Liniendiagramm: Anzahl Blobs über die Zeit. */
export class PopulationChart {
  #plot;

  constructor(container) {
    const options = {
      width: container.clientWidth,
      height: CHART_HEIGHT,
      scales: {
        x: { time: false },
        y: { range: (_, min, max) => [0, Math.max(10, max * 1.1)] },
      },
      axes: [{ label: 'Zeit (Sekunden)' }, { size: 45 }],
      series: [
        { label: 'Zeit', value: (_, time) => (time === null ? '–' : `${Math.round(time)} s`) },
        { label: 'Blobs', stroke: '#2e7d5b', fill: 'rgb(46 125 91 / 12%)', width: 2 },
      ],
    };
    this.#plot = new uPlot(options, [[], []], container);
    new ResizeObserver(() => {
      this.#plot.setSize({ width: container.clientWidth, height: CHART_HEIGHT });
    }).observe(container);
  }

  update({ times, counts }) {
    this.#plot.setData([times, counts]);
  }
}
