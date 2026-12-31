'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { ProjectCard } from '@/lib/projects'
import { WorkTabs, type WorkFilterValue } from '@/components/work-tabs'

export function HomeWorkFilter({ projects }: { projects: ProjectCard[] }) {
  const [filter, setFilter] = useState<WorkFilterValue>('all')
  const visible = projects.filter((project) => filter === 'all' || project.category === filter)
  return (
    <>
      <WorkTabs value={filter} onChange={setFilter} allLabel="All work" />
      <div className="home-work-scroll">
        <div className="project-list">
          {visible.map((project, index) => (
            <a className="project-row" key={project.slug} href={`/builds/${project.slug}`}>
              <span className="project-number">{String(index + 1).padStart(2, '0')}</span>
              <div className="project-main">
                <p className="project-kind">{project.kind}</p>
                <h3>{project.title}</h3>
                <p>{project.summary}</p>
                {project.family.length > 0 && (
                  <p className="project-family">
                    Includes{' '}
                    {project.family.map((member) => member.title.split(' — ')[0]).join(' · ')}
                  </p>
                )}
                <div className="tag-list">
                  {project.stack.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </div>
              <div className="project-impact">
                <p className="eyebrow">Outcome</p>
                <p>{project.impact}</p>
                <ArrowUpRight size={19} />
              </div>
            </a>
          ))}
        </div>
      </div>
      <Link className="text-link home-work-more" href="/builds">
        View all builds <ArrowUpRight size={16} />
      </Link>
    </>
  )
}
