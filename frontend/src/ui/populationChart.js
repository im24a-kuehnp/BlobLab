import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

const CHART_HEIGHT = 120;
const INK = '#1b1f3b';
const AXIS = {
  font: '13px "Fredoka Variable", sans-serif',
  stroke: INK,
  grid: { stroke: 'rgb(27 31 59 / 12%)', width: 1 },
};

/** Liniendiagramm: Anzahl Blobs über die Zeit. */
export class PopulationChart {
  #plot;

  constructor(container) {
    const options = {
      width: container.clientWidth,
      height: CHART_HEIGHT,
      legend: { show: false },
      cursor: { show: false },
      scales: {
        x: { time: false },
        y: { range: (_, min, max) => [0, Math.max(10, max * 1.1)] },
      },
      axes: [
        { ...AXIS, size: 26, values: (_, times) => times.map((time) => `${time} s`) },
        { ...AXIS, size: 38 },
      ],
      series: [
        {},
        { stroke: '#ff7a59', fill: 'rgb(255 122 89 / 25%)', width: 3, points: { show: false } },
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
