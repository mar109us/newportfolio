const GITHUB = {
   username: "mar109us",
   topLanguageCount: 10,
   contributionsApi: "https://github-contributions-api.jogruber.de/v4",
};

async function fetchJson(url) {
   const response = await fetch(url);
   if (!response.ok) {
      console.error(`GitHub request failed with status ${response.status}: ${url}`);
      return null;
   }
   return await response.json();
}

function sumStars(repos) {
   let total = 0;
   for (const repo of repos) {
      total += repo.stargazers_count;
   }
   return total;
}

function countLanguages(repos) {
   const counts = {};
   for (const repo of repos) {
      const language = repo.language;
      if (language) {
         if (!counts[language]) counts[language] = 0;
         counts[language] += 1;
      }
   }
   return counts;
}

function getTopLanguages(languageCounts, amount) {
   const languages = Object.keys(languageCounts);
   languages.sort((first, second) => languageCounts[second] - languageCounts[first]);
   return languages.slice(0, amount);
}

function toLocalDate(dateKey) {
   return new Date(`${dateKey}T00:00:00`);
}

function buildGridCells(days) {
   const cells = [];
   let position = toLocalDate(days[0].date).getDay();
   for (const day of days) {
      cells.push({
         date: day.date,
         count: day.count,
         level: day.level,
         row: (position % 7) + 2,
         column: Math.floor(position / 7) + 2,
      });
      position += 1;
   }
   return cells;
}

function buildMonthLabels(cells) {
   const labels = [];
   let lastMonth = null;
   for (const cell of cells) {
      const date = toLocalDate(cell.date);
      let isSunday = false;
      if (cell.row === 2) isSunday = true;
      if (isSunday && date.getMonth() !== lastMonth) {
         labels.push({
            name: date.toLocaleDateString("en-US", {
               month: "short",
            }),
            column: cell.column,
         });
         lastMonth = date.getMonth();
      }
   }
   return labels;
}

function escapeHtml(text) {
   let escaped = String(text);
   escaped = escaped.replaceAll("&", "&amp;");
   escaped = escaped.replaceAll("<", "&lt;");
   escaped = escaped.replaceAll(">", "&gt;");
   escaped = escaped.replaceAll('"', "&quot;");
   escaped = escaped.replaceAll("'", "&#39;");
   return escaped;
}

function renderStatRow(label, value) {
   return `<span class="flex justify-between"><p>${escapeHtml(label)}</p><p>${escapeHtml(value)}</p></span>`;
}

function renderProfile(stats) {
   return `
      <h4><b>Profile</b></h4>
      ${renderStatRow("Public repos", stats.profile.public_repos)}
      ${renderStatRow("Followers", stats.profile.followers)}
      ${renderStatRow("Following", stats.profile.following)}
      ${renderStatRow("On GitHub", `${stats.accountAgeYears} years`)}
      ${renderStatRow("Total stars", stats.totalStars)}
      ${renderStatRow("Top languages", stats.topLanguages.join(", "))}
      <hr />`;
}

function renderDayLabels() {
   return `
      <span class="graph-label day-label" style="grid-row: 3; grid-column: 1">Mon</span>
      <span class="graph-label day-label" style="grid-row: 5; grid-column: 1">Wed</span>
      <span class="graph-label day-label" style="grid-row: 7; grid-column: 1">Fri</span>`;
}

function renderMonthLabels(labels) {
   let html = "";
   for (const label of labels) {
      html += `<span class="graph-label" style="grid-row: 1; grid-column: ${label.column}">${label.name}</span>`;
   }
   return html;
}

function renderDayCells(cells) {
   let html = "";
   for (const cell of cells) {
      html += `<div class="graph-day level-${cell.level}" style="grid-row: ${cell.row}; grid-column: ${cell.column}" title="${cell.date}: ${cell.count} contributions"></div>`;
   }
   return html;
}

function renderLegend() {
   let html = `<span class="graph-label">Less</span>`;
   for (const level of [0, 1, 2, 3, 4]) {
      html += `<div class="graph-day level-${level}"></div>`;
   }
   return `<div class="graph-legend">${html}<span class="graph-label">More</span></div>`;
}

function renderContributionGraph(contributions) {
   if (!contributions) return `<p>Could not load the contribution graph right now.</p>`;

   const cells = buildGridCells(contributions.contributions);
   const total = contributions.total.lastYear.toLocaleString("en-US");
   return `
      <h4><b>${total} contributions in the last year</b></h4>
      <div class="contribution-graph">
         ${renderMonthLabels(buildMonthLabels(cells))}
         ${renderDayLabels()}
         ${renderDayCells(cells)}
      </div>
      ${renderLegend()}`;
}

function renderGithubStats(container, stats) {
   container.innerHTML = `
      ${renderProfile(stats)}
      ${renderContributionGraph(stats.contributions)}`;
}

function renderGithubError(container) {
   container.innerHTML = `
      <h3 class="flex justify-center padding black">STATS</h3>
      <p>Could not load GitHub stats right now.</p>`;
}

function buildStats(profile, repos, contributions) {
   const today = new Date();
   return {
      profile: profile,
      accountAgeYears: today.getFullYear() - new Date(profile.created_at).getFullYear(),
      totalStars: sumStars(repos),
      topLanguages: getTopLanguages(countLanguages(repos), GITHUB.topLanguageCount),
      contributions: contributions,
   };
}

async function loadGithubStats() {
   const container = document.getElementById("github-stats");
   if (!container) return;

   const baseUrl = `https://api.github.com/users/${GITHUB.username}`;
   try {
      const profile = await fetchJson(baseUrl);
      const repos = await fetchJson(`${baseUrl}/repos?sort=pushed&per_page=100`);
      if (!profile || !repos) {
         renderGithubError(container);
         return;
      }

      const contributions = await fetchJson(`${GITHUB.contributionsApi}/${GITHUB.username}?y=last`);
      const stats = buildStats(profile, repos, contributions);
      console.table(stats.topLanguages);
      console.log("Total stars:", stats.totalStars);
      renderGithubStats(container, stats);
   } catch (error) {
      console.error("Could not reach GitHub (network error):", error);
      renderGithubError(container);
   }
}

loadGithubStats();
