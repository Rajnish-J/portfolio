import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BackLink } from '@/components/back-link'
import { posts, postBodies, getReadingStats } from '@/lib/portfolio-data'
import { PopIn } from '@/components/pop-in'
import { TracingBeam } from '@/components/ui/tracing-beam'
import { renderInline } from '@/lib/render-inline'

function ArticleBlock({ block }: { block: (typeof postBodies)[string][number] }) {
  switch (block.type) {
    case 'lede':
      return <blockquote className="article-lede-quote">{renderInline(block.text)}</blockquote>
    case 'section':
      return (
        <div className="article-section">
          <p className="article-section-label">
            {block.index} — {block.label}
          </p>
          <h2 className="article-section-heading">{block.heading}</h2>
        </div>
      )
    case 'paragraph':
      return <p>{renderInline(block.text)}</p>
    case 'quote':
      return <blockquote className="article-quote">{renderInline(block.text)}</blockquote>
    case 'image':
      return (
        <figure className="article-image">
          <img src={block.src} alt={block.alt} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      )
    case 'imageGrid':
      return (
        <div className="article-image-grid">
          {block.images.map((image) => (
            <figure className="article-image" key={image.src}>
              <img src={image.src} alt={image.alt} />
              {image.caption && <figcaption>{image.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )
    case 'list':
      return (
        <ul className="article-list">
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item)}</li>
          ))}
        </ul>
      )
    case 'code':
      return (
        <pre className="article-code">
          <code>{block.code}</code>
        </pre>
      )
    default:
      return null
  }
}

export function generateStaticParams() {
  return posts.map((post) => ({ slug: post.slug }))
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = posts.find((item) => item.slug === slug)
  return { title: post ? `${post.title} — Rajnish J` : 'Writing — Rajnish J' }
}
export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = posts.find((item) => item.slug === slug)
  if (!post) notFound()
  const blocks = postBodies[post.slug]
  const stats = getReadingStats(blocks)
  const initials = post.author
    .split(' ')
    .map((word) => word[0])
    .join('')
    .toUpperCase()
  return (
    <main className="article-shell">
      <SiteHeader />
      <article className="article-page section-wrap">
        <p className="eyebrow">
          {post.tags.join(' · ')} · {stats.minutes} min read · {stats.words} words
        </p>
        <BackLink href="/blog" label="All writing" />
        <h1>{post.title}</h1>
        <p className="article-lede">{post.excerpt}</p>
        <div className="article-byline">
          <span className="blog-avatar">{initials}</span>
          <div>
            <p>{post.author}</p>
            <p>published {post.date}</p>
          </div>
        </div>
        <TracingBeam className="max-w-none">
          <div className="article-body">
            {blocks.map((block, index) => (
              <PopIn key={index}>
                <ArticleBlock block={block} />
              </PopIn>
            ))}
          </div>
        </TracingBeam>
      </article>
      <SiteFooter>
        <Link href="/blog">
          More notes <ArrowUpRight size={15} />
        </Link>
      </SiteFooter>
    </main>
  )
}
