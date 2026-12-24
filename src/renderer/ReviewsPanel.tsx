import type { ReviewFetchResult } from '../shared/api'
import { t } from '../contract/copy'
import { extra } from '../copy.extra'
import { useRemote } from './state'
import { Spinner } from './components'

function reviewMessage(result: ReviewFetchResult | undefined): string {
  if (result?.status === 'available') return result.items.length ? '' : extra.reviewsEmpty
  if (result?.reason === 'provider-failed') return extra.reviewsFailed
  return extra.reviewsUnavailable
}

export function ReviewsPanel({ id }: { id: string }) {
  const result = useRemote(
    () => window.panda.reviews?.fetch(id) ?? Promise.resolve<ReviewFetchResult>({ status: 'unavailable', reason: 'no-no-setup-provider' }),
    [id],
  )
  const data = result.data
  return <section className="section review-status" aria-live="polite">
    <header className="section__head"><h2 className="section__title">{extra.reviewsTitle}</h2></header>
    {result.loading && !data
      ? <Spinner />
      : data?.status === 'available' && data.items.length
        ? <div className="review-status__list">{data.items.map(item => <article className="review-status__item" key={item.id}>
          <div className="review-status__item-head"><strong>{item.author}</strong>{item.rating !== undefined && <span>{item.rating.toFixed(1)}</span>}</div>
          {item.title && <h3>{item.title}</h3>}
          <p>{item.content}</p>
        </article>)}</div>
        : result.error
          ? <div className="setrow" role="alert"><span className="setrow__label">{extra.reviewsFailed}</span><button className="btn btn--sm" onClick={result.reload}>{t.action.retry}</button></div>
          : <div className="setrow"><span className="setrow__label">{reviewMessage(data)}</span></div>}
  </section>
}
