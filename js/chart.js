/* ============================================
   DokiDoki 记账 — 图表模块 (chart.js)
   Chart.js 饼图：展示当月各分类支出占比
   ============================================ */

let pieChart = null;

function initPieChart() {
  const ctx = document.getElementById('pie-chart').getContext('2d');
  pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{
        data: [],
        backgroundColor: [],
        borderColor: 'transparent',
        borderWidth: 0,
        hoverBorderWidth: 2,
        hoverBorderColor: 'rgba(255,255,255,0.5)',
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '60%',
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: 'rgba(0,0,0,0.8)',
          titleFont: { size: 14 },
          bodyFont: { size: 13 },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: function (ctx) {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const percent = total > 0 ? Math.round((ctx.raw / total) * 100) : 0;
              return ` ${ctx.label}: ¥${ctx.raw.toFixed(2)} (${percent}%)`;
            },
          },
        },
      },
    },
  });
}

function updatePieChart(month) {
  const stats = getCategoryStats(month);
  const categories = CATEGORIES.filter(c => stats[c.id] > 0);

  const chartEmpty = document.getElementById('chart-empty');
  const chartWrapper = document.querySelector('.chart-wrapper');

  if (categories.length === 0) {
    chartEmpty.classList.add('visible');
    chartWrapper.style.display = 'none';
    if (pieChart) {
      pieChart.data.labels = [];
      pieChart.data.datasets[0].data = [];
      pieChart.data.datasets[0].backgroundColor = [];
      pieChart.update();
    }
    return;
  }

  chartEmpty.classList.remove('visible');
  chartWrapper.style.display = 'block';

  if (!pieChart) {
    initPieChart();
  }

  pieChart.data.labels = categories.map(c => c.id);
  pieChart.data.datasets[0].data = categories.map(c => stats[c.id]);
  pieChart.data.datasets[0].backgroundColor = categories.map(c => c.color);
  pieChart.update();
}