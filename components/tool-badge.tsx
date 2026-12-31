/* Logos too dark for the dark theme, which are turned light there. */
const DARK_LOGOS = new Set([
  'ai-sdk',
  'anthropic',
  'azure-openai',
  'better-auth',
  'expo',
  'fastify',
  'github',
  'github-copilot',
  'langgraph',
  'mcp',
  'mdx',
  'mysql',
  'nextjs',
  'openai',
  'radix-ui',
  'shadcn-ui',
  'vercel',
  'websockets',
  'xterm',
])

/* `image` is a file in public/toolkit: the tool's own logo, or a drawing where it has none. Inside
   `.tool-pills` it wiggles when its pill is hovered. */
export function ToolBadge({ image }: { image: string }) {
  return (
    <span className="tool-badge">
      <img
        className={DARK_LOGOS.has(image) ? 'dark-logo' : undefined}
        src={`/toolkit/${image}.svg`}
        alt=""
        width={20}
        height={20}
        loading="lazy"
      />
    </span>
  )
}
