import { ArrowUpRight, Star } from 'lucide-react'
import { formatRelativeTime } from '@/components/recent-repos'
import type { RecentRepo, RepoStat } from '@/lib/github'

type Tile = Omit<RepoStat, 'stars'> & Partial<RecentRepo & RepoStat> & { featured?: boolean }

/* The active repos and the featured ones as one set of tiles, each repo once. */
export function GithubRepos({ recent, featured }: { recent: RecentRepo[]; featured: RepoStat[] }) {
  const tiles = new Map<string, Tile>(recent.map((repo) => [repo.url, repo]))
  for (const repo of featured)
    tiles.set(repo.url, { ...tiles.get(repo.url), ...repo, featured: true })

  return (
    <ul className="gh-repos">
      {[...tiles.values()].map((repo) => (
        <li key={repo.url}>
          <div className="gh-repo-head">
            <h3>{repo.name}</h3>
            <a
              className="repo-open"
              href={repo.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${repo.name} on GitHub`}
              title="Open on GitHub"
            >
              <ArrowUpRight size={16} />
            </a>
          </div>
          {repo.description && <p>{repo.description}</p>}
          <div className="gh-repo-meta">
            {repo.language && (
              <span>
                <i className="language-dot" style={{ background: repo.language.color }} />
                {repo.language.name}
              </span>
            )}
            {repo.commits !== undefined && (
              <span>
                {repo.commits} commit{repo.commits === 1 ? '' : 's'}
              </span>
            )}
            {repo.stars !== undefined && (
              <span>
                <Star size={12} aria-label="Stars" /> {repo.stars}
              </span>
            )}
            {repo.pushedAt && <span>Updated {formatRelativeTime(repo.pushedAt)}</span>}
            {repo.featured && <span className="gh-repo-featured">Featured</span>}
          </div>
        </li>
      ))}
    </ul>
  )
}
