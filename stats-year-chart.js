let yearChartInstance = null;

const yearChartText = {
    fr: {
        annualTitle: 'Évolution par année',
        sessionTitle: 'Évolution par session',
        detailTitle: year => `Détail ${year} par session`,
        dataset: 'Interventions',
        sessions: { printemps: 'Printemps', speciale: 'Spéciale', ete: 'Été', automne: 'Automne', hiver: 'Hiver', autre: 'Hors session' }
    }
};

function countObjectsByYear(items) {
    const counts = {};
    for (const item of items) {
        if (!item.date) continue;
        const year = item.date.slice(0, 4);
        counts[year] = (counts[year] || 0) + 1;
    }
    return Object.keys(counts).sort().map(year => ({ id: year, label: year, count: counts[year] }));
}

function countObjectsBySession(items, sessions, year, language) {
    const text = yearChartText[language];
    const points = sessions
        .filter(session => session.start <= `${year}-12-31` && session.end >= `${year}-01-01`)
        .sort((a, b) => a.start.localeCompare(b.start))
        .map(session => ({ ...session, label: text.sessions[session.id.split('-')[1]] || session.id, count: 0 }));
    const outside = { id: 'autre', label: text.sessions.autre, count: 0 };

    for (const item of items) {
        if (!item.date?.startsWith(`${year}-`)) continue;
        const point = points.find(session => item.date >= session.start && item.date <= session.end) || outside;
        point.count++;
    }

    const startDate = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const labels = points.map(point => point.label);
    for (const [index, point] of points.entries()) {
        if (labels.indexOf(point.label) !== index || labels.lastIndexOf(point.label) !== index) {
            point.label += ` (${startDate.format(new Date(point.start))})`;
        }
    }
    if (outside.count > 0) points.push(outside);
    return points;
}

function showSessionDetail(year, points, text, buildObjectsUrl) {
    const detail = document.getElementById('sessionDetail');
    const grid = document.createElement('div');
    grid.className = 'session-detail-grid';
    for (const point of points) {
        if (point.count === 0) continue;
        const link = document.createElement('a');
        link.className = 'session-detail-item';
        link.href = buildObjectsUrl({ year, session: point.id });
        const name = document.createElement('span');
        name.className = 'session-name';
        name.textContent = point.label;
        const count = document.createElement('span');
        count.className = 'session-count';
        count.textContent = point.count;
        link.append(name, count);
        grid.append(link);
    }
    document.getElementById('sessionDetailTitle').textContent = text.detailTitle(year);
    document.getElementById('sessionDetailContent').replaceChildren(grid);
    detail.style.display = 'block';
}

const pulsePlugin = {
    id: 'pulseEffect',
    afterDraw(chart) {
        const points = chart.getDatasetMeta(0).data;
        if (!points.length) return;

        const time = Date.now() / 1000;
        const pulseRadius = 8 + Math.sin(time * 3) * 4;
        const pulseOpacity = 0.3 + Math.sin(time * 3) * 0.2;
        const ctx = chart.ctx;
        for (const point of points) {
            ctx.beginPath();
            ctx.arc(point.x, point.y, pulseRadius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(234, 90, 79, ${pulseOpacity})`;
            ctx.fill();
            ctx.closePath();
        }
        requestAnimationFrame(() => {
            if (chart.ctx) chart.draw();
        });
    }
};

function renderYearChart(items, sessions, years, buildObjectsUrl) {
    if (yearChartInstance) yearChartInstance.destroy();

    const language = document.documentElement.lang;
    const text = yearChartText[language];
    const selectedYear = years.length === 1 ? years[0] : null;
    const points = selectedYear
        ? countObjectsBySession(items, sessions, selectedYear, language)
        : countObjectsByYear(items);
    const outsideSessionSegmentColor = ({ p1DataIndex }) =>
        points[p1DataIndex].id === 'autre' ? 'transparent' : undefined;

    document.getElementById('sessionDetail').style.display = 'none';
    document.getElementById('yearChartTitle').textContent = selectedYear
        ? `${text.sessionTitle} · ${selectedYear}`
        : text.annualTitle;

    const ctx = document.getElementById('yearChart').getContext('2d');
    yearChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: points.map(point => point.label),
            datasets: [{
                label: text.dataset,
                data: points.map(point => point.count),
                borderColor: '#2196F3',
                backgroundColor: 'rgba(33, 150, 243, 0.1)',
                segment: {
                    borderColor: outsideSessionSegmentColor,
                    backgroundColor: outsideSessionSegmentColor
                },
                fill: true,
                tension: 0.3,
                pointRadius: 6,
                pointBackgroundColor: '#1D5C9E',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointHoverRadius: 10,
                pointHitRadius: 15
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            onClick(event, elements) {
                if (!elements.length) return;
                const point = points[elements[0].index];
                if (selectedYear) {
                    window.location.href = buildObjectsUrl({ year: selectedYear, session: point.id });
                } else {
                    const detail = countObjectsBySession(items, sessions, point.id, language);
                    showSessionDetail(point.id, detail, text, buildObjectsUrl);
                }
            }
        },
        plugins: [pulsePlugin]
    });
}
