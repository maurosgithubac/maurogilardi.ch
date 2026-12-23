import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/newsletter-form";
import { DotTitle, HoleTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";
import type { HomePost } from "@/components/home/types";

/** Blog in Kurzform: Die neusten Beiträge werden wie Karten ausgeteilt. */
export function JournalSection({ posts }: { posts: HomePost[] }) {
  if (posts.length === 0) return null;
  return (
    <section className="hn-journal" aria-labelledby="latest-title">
      <h2 id="latest-title" className="sc-title">
        <DotTitle text="Tour-Tagebuch." />
      </h2>
      <Scene as="ul" effect="deal" className="hn-journal__cards mg-swipe">
        {posts.map((post) => (
          <li key={post.id}>
            <Link href={`/blog/${post.slug}`} className="hn-post">
              {post.image_url ? <Image src={post.image_url} alt="" fill quality={85} sizes="(max-width: 719px) 80vw, 33vw" /> : null}
              <h3>{post.title}</h3>
            </Link>
          </li>
        ))}
      </Scene>
      <Link href="/blog" className="mg-btn mg-btn--dark mg-btn--lg">
        Alle Beiträge
      </Link>
    </section>
  );
}

export function NewsletterSection() {
  return (
    <section id="newsletter" className="hn-news" data-theme="dark" aria-labelledby="hn-news-title">
      <Image src="/brand-assets/images/home/mauro-gilardi-durchschwung-tal.jpg" alt="" fill sizes="100vw" className="hn-cover hn-news__img" />
      <div className="hn-news__copy">
        <h2 id="hn-news-title" className="sc-title">
          <HoleTitle text="Post von der Tour." />
        </h2>
        <NewsletterForm tone="light" />
      </div>
    </section>
  );
}
