import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outFile = path.join(outDir, 'github.json');

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch (render will use sample data).');
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const username = config.username;

const query = `
query($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'tanishbasu2002-profile-cards',
  },
  body: JSON.stringify({ query, variables: { login: username } }),
});

if (!res.ok) {
  throw new Error(`GitHub API responded with ${res.status}: ${await res.text()}`);
}

const json = await res.json();
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data.user;
const cc = user.contributionsCollection;
const repoNodes = user.repositories.nodes || [];

const stars = repoNodes.reduce((acc, r) => acc + (r.stargazerCount || 0), 0);
const langTotals = new Map();
for (const repo of repoNodes) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node.name;
    const prev = langTotals.get(name) || { name, color: edge.node.color || '#E1141A', size: 0 };
    prev.size += edge.size;
    langTotals.set(name, prev);
  }
}

const languages = [...langTotals.values()]
  .sort((a, b) => b.size - a.size);

const payload = {
  fetchedAt: new Date().toISOString(),
  username,
  stats: {
    commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
    prs: cc.totalPullRequestContributions || 0,
    issues: cc.totalIssueContributions || 0,
    stars,
    repos: user.repositories.totalCount || 0,
    followers: user.followers?.totalCount || 0,
  },
  calendar: cc.contributionCalendar,
  languages,
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outFile, JSON.stringify(payload, null, 2));
console.log(`Saved GitHub data for ${username} to ${outFile}`);
