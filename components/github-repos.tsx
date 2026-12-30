import { Star } from 'lucide-react'
import { formatRelativeTime } from '@/components/recent-repos'
import type { RecentRepo, RepoStat } from '@/lib/github'

/* One compact list for both kinds of repo: recent ones carry commits and a date, featured ones
   carry stars. */
export function GithubRepos({ repos }: { repos: (RecentRepo | RepoStat)[] }) {
  return (
    <ul className="gh-repos">
      {repos.map((repo) => (
        <li key={repo.name}>
          <a href={repo.url} target="_blank" rel="noreferrer">
            <h3>{repo.name}</h3>
            {repo.description && <p>{repo.description}</p>}
            <div className="gh-repo-meta">
              {repo.language && (
                <span>
                  <i className="language-dot" style={{ background: repo.language.color }} />
                  {repo.language.name}
                </span>
              )}
              {'commits' in repo ? (
                <>
                  <span>
                    {repo.commits} commit{repo.commits === 1 ? '' : 's'}
                  </span>
                  <span>Updated {formatRelativeTime(repo.pushedAt)}</span>
                </>
              ) : (
                <span>
                  <Star size={12} aria-label="Stars" /> {repo.stars}
                </span>
              )}
            </div>
          </a>
        </li>
      ))}
    </ul>
  )
}
