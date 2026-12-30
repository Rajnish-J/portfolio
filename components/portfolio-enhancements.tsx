'use client'

import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Brain,
  Cloud,
  Code2,
  Database,
  LayoutGrid,
  Server,
  ShieldCheck,
} from 'lucide-react'
import { contactInfo } from '@/lib/portfolio-data'
import SkillDots from '@/components/skill-dots'

export const socialLinks = [
  ['LinkedIn', contactInfo.linkedinUrl],
  ['GitHub', contactInfo.githubUrl],
  ['Instagram', 'https://instagram.com/_rajnish_07'],
  ['LeetCode', 'https://leetcode.com/u/Rajnish_2002'],
  ['X', 'https://x.com/RAJNISH65432447'],
] as const

const PHRASES = ['agentic tools.', 'AI systems.', 'real products.']

/* The sites' own marks, as [viewBox, path]. Instagram's is drawn in lines below. */
const SOCIAL_MARKS = {
  LinkedIn: [
    '0 0 128 128',
    'M116 3H12a8.91 8.91 0 00-9 8.8v104.42a8.91 8.91 0 009 8.78h104a8.93 8.93 0 009-8.81V11.77A8.93 8.93 0 00116 3zM39.17 107H21.06V48.73h18.11zm-9-66.21a10.5 10.5 0 1110.49-10.5 10.5 10.5 0 01-10.54 10.48zM107 107H88.89V78.65c0-6.75-.12-15.44-9.41-15.44s-10.87 7.36-10.87 15V107H50.53V48.73h17.36v8h.24c2.42-4.58 8.32-9.41 17.13-9.41C103.6 47.28 107 59.35 107 75z',
  ],
  GitHub: [
    '0 0 24 24',
    'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  ],
  LeetCode: [
    '0 0 24 24',
    'M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0-1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38-1.382 1.38 1.38 0 0 0-1.38-1.382z',
  ],
  X: [
    '0 0 24 24',
    'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z',
  ],
} as const

export function SocialMark({
  name,
  size = 17,
}: {
  name: (typeof socialLinks)[number][0]
  size?: number
}) {
  if (name === 'Instagram')
    return (
      <svg
        aria-hidden="true"
        viewBox="2 2 20 20"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17" cy="7" r=".8" fill="currentColor" stroke="none" />
      </svg>
    )
  const [viewBox, path] = SOCIAL_MARKS[name]
  return (
    <svg aria-hidden="true" viewBox={viewBox} width={size} height={size} fill="currentColor">
      <path d={path} />
    </svg>
  )
}

export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'social-links compact' : 'social-links'}>
      {socialLinks.map(([label, href]) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          title={`Open ${label}`}
        >
          <span className="social-mark">
            <SocialMark name={label} size={compact ? 15 : 17} />
          </span>
          <span>{compact ? '' : label}</span>
        </a>
      ))}
    </div>
  )
}

export function TypewriterHeadline() {
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [text, setText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const phrase = PHRASES[phraseIndex]
  const paused = !deleting && text === phrase
  useEffect(() => {
    if (!deleting && text === phrase) {
      const hold = window.setTimeout(() => {
        setDeleting(true)
      }, 1200)
      return () => window.clearTimeout(hold)
    }
    if (deleting && text === '') {
      // Timer-driven state transition (advance to the next phrase), not a derivable value —
      // there's no pure computation for "should we start typing the next phrase now".
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDeleting(false)
      setPhraseIndex((index) => (index + 1) % PHRASES.length)
      return
    }
    const timer = window.setTimeout(
      () => setText(deleting ? phrase.slice(0, text.length - 1) : phrase.slice(0, text.length + 1)),
      deleting ? 48 : 86,
    )
    return () => window.clearTimeout(timer)
  }, [deleting, phrase, phraseIndex, text])
  return (
    <h1>
      I build
      <br />
      <em className="typewriter-word">
        {text}
        <span
          className={paused ? 'typewriter-caret is-blinking' : 'typewriter-caret'}
          aria-hidden="true"
        />
      </em>
    </h1>
  )
}

const TIERS = { 3: 'core', 2: 'working', 1: 'familiar' } as const

/* `image` is a file in public/toolkit: the tool's own logo, or a drawing where it has none. */
function SkillBadge({ image }: { image: string }) {
  return (
    <span className="tool-badge">
      <img src={`/toolkit/${image}.svg`} alt="" width={22} height={22} loading="lazy" />
    </span>
  )
}

export function Toolkit() {
  const groups = [
    [
      'Languages',
      'The building blocks, day to day',
      Code2,
      [
        ['Python', 3, 'python'],
        ['TypeScript', 3, 'typescript'],
        ['JavaScript', 2, 'javascript'],
        ['Java', 2, 'java'],
        ['Go', 1, 'go'],
      ],
    ],
    [
      'Frontend',
      'Interfaces people actually enjoy using',
      LayoutGrid,
      [
        ['React.js', 3, 'react'],
        ['Next.js', 3, 'nextjs'],
        ['Tailwind CSS', 3, 'tailwindcss'],
      ],
    ],
    [
      'Backend',
      'Designing systems that last',
      Server,
      [
        ['FastAPI', 3, 'fastapi'],
        ['Spring Boot', 2, 'spring-boot'],
        ['REST APIs', 3, 'rest-apis'],
        ['WebSockets', 1, 'websockets'],
        ['Microservices', 2, 'microservices'],
      ],
    ],
    [
      'AI',
      'Building intelligent, agentic workflows',
      Brain,
      [
        ['Azure AI Foundry', 3, 'azure-ai-foundry'],
        ['Azure OpenAI', 3, 'azure-openai'],
        ['LangChain', 2, 'langchain'],
        ['LangGraph', 2, 'langgraph'],
        ['RAG', 3, 'rag'],
        ['MCP', 2, 'mcp'],
        ['AI SDK', 2, 'ai-sdk'],
        ['Claude Code', 3, 'claude-code'],
        ['GitHub Copilot', 2, 'github-copilot'],
        ['Prompt Engineering', 3, 'prompt-engineering'],
        ['AI Agents', 3, 'ai-agents'],
      ],
    ],
    [
      'Infrastructure',
      'Shipping it and keeping it healthy',
      Cloud,
      [
        ['OpenTofu', 3, 'opentofu'],
        ['Terraform', 2, 'terraform'],
        ['GitHub Actions', 2, 'github-actions'],
        ['Docker', 2, 'docker'],
        ['Git', 3, 'git'],
      ],
    ],
    [
      'Database',
      'Where the state actually lives',
      Database,
      [
        ['PostgreSQL', 3, 'postgresql'],
        ['MySQL', 2, 'mysql'],
        ['NeonDB', 2, 'neon'],
      ],
    ],
    [
      'Architecture',
      'The patterns that hold enterprise systems together',
      ShieldCheck,
      [
        ['RBAC', 3, 'rbac'],
        ['Authentication', 3, 'authentication'],
        ['Authorization', 2, 'authorization'],
        ['Caching', 2, 'caching'],
        ['Multi-Tenant Systems', 2, 'multi-tenant-systems'],
        ['System Design', 3, 'system-design'],
      ],
    ],
  ] as const
  return (
    <>
      <div className="toolkit-legend">
        {([3, 2, 1] as const).map((tier) => (
          <span key={tier}>
            <SkillDots level={tier} /> {TIERS[tier]}
          </span>
        ))}
      </div>
      <div className="toolkit-grid">
        {groups.map(([title, description, Icon, items], index) => (
          <article className={`toolkit-card toolkit-${index}`} key={title}>
            <Icon className="toolkit-watermark" aria-hidden="true" />
            <div className="toolkit-card-header">
              <div className="toolkit-icon">
                <Icon size={18} />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <div className="tool-pills">
              {items.map(([item, tier, image]) => (
                <span key={item} title={`${item} — ${TIERS[tier]}`}>
                  <SkillBadge image={image} />
                  <span className="tool-name">{item}</span>
                  <SkillDots level={tier} />
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function FloatingRole() {
  return (
    <div className="floating-role" aria-label="Software Engineer">
      <span className="status-dot" /> Software Engineer
    </div>
  )
}
export function ThemeAwareSocials() {
  return <SocialLinks compact />
}
export function DownloadIndividual({ href, label }: { href: string; label: string }) {
  return (
    <a className="document-individual" href={href} download>
      {label}
      <ArrowUpRight size={14} />
    </a>
  )
}
