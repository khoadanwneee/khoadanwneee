import { mkdir, readFile, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN?.trim();
const file = path => new URL(path, import.meta.url);

async function query(document, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'profile-cards'
    },
    body: JSON.stringify({ query: document, variables }),
    signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error(`GitHub GraphQL returned HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(errors.map(e => e.message).join('\n'));
  return data;
}

const languageFields = `
  edges { size node { name color } }
  pageInfo { hasNextPage endCursor }
`;

async function collect(login) {
  // GitHub defines the rolling year and the user's local calendar day.
  const { user } = await query(`
    query Profile($login: String!) {
      user(login: $login) {
        followers { totalCount }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          contributionCalendar {
            totalContributions
            weeks { contributionDays { date contributionCount contributionLevel } }
          }
        }
      }
    }`, { login });
  if (!user) throw new Error(`Unknown GitHub user ${login}`);
  const activity = user.contributionsCollection;
  const calendar = activity.contributionCalendar;
  const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
  const days = calendar.weeks.flatMap(week => week.contributionDays.map(day => ({
    date: day.date, count: day.contributionCount, level: levels.indexOf(day.contributionLevel)
  })));
  if (!days.length || days.some(d => d.level < 0) ||
      days.reduce((sum, d) => sum + d.count, 0) !== calendar.totalContributions) {
    throw new Error('Incomplete GitHub contribution calendar');
  }

  let cursor = null, stars = 0, repos = 0;
  const languages = new Map();
  do {
    const page = await query(`
      query Repos($login: String!, $cursor: String) {
        user(login: $login) {
          repositories(first: 50, after: $cursor, ownerAffiliations: [OWNER], privacy: PUBLIC) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id stargazerCount
              languages(first: 100) { ${languageFields} }
            }
          }
        }
      }`, { login, cursor });
    const { nodes, pageInfo } = page.user.repositories;
    for (const repo of nodes) {
      repos++;
      stars += repo.stargazerCount;
      let batch = repo.languages;
      while (batch) {
        for (const { node, size } of batch.edges) {
          const entry = languages.get(node.name) ?? { ...node, size: 0 };
          entry.size += size;
          languages.set(node.name, entry);
        }
        if (!batch.pageInfo.hasNextPage) break;
        const more = await query(`
          query MoreLanguages($id: ID!, $cursor: String!) {
            node(id: $id) {
              ... on Repository { languages(first: 100, after: $cursor) { ${languageFields} } }
            }
          }`, { id: repo.id, cursor: batch.pageInfo.endCursor });
        batch = more.node.languages;
      }
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);
  return {
    login,
    stats: {
      commits: activity.totalCommitContributions,
      prs: activity.totalPullRequestContributions,
      issues: activity.totalIssueContributions,
      stars, repos, followers: user.followers.totalCount
    },
    languages: [...languages.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name)),
    days
  };
}

if (!token) {
  console.log('No GITHUB_TOKEN. Skipping fetch and keeping any existing data.');
} else {
  const { username } = JSON.parse(await readFile(file('config.json'), 'utf8'));
  const data = await collect(username);
  await mkdir(file('data/'), { recursive: true });
  await writeFile(file('data/github.json'), JSON.stringify(data, null, 2) + '\n');
  console.log(`Fetched ${data.days.length} days and ${data.stats.repos} public repos for @${username}.`);
}
