import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../context/useLanguage'
import { FLOWERS } from '../data/flowers'
import { ArrowRightIcon } from './Icons'
import './FlowerSelection.css'

export default function FlowerSelection() {
  const navigate = useNavigate()
  const { t } = useLanguage()

  const handleSelectFlower = (flowerId) => {
    navigate(`/flower/${flowerId}`)
  }

  return (
    <section id="choose-flower" className="flower-section">
      <div className="container">
        <header className="flower-section__header">
          <span className="section-eyebrow">{t('flowerSection.eyebrow')}</span>
          <h2 className="section-heading">{t('flowerSection.title')}</h2>
          <p className="section-subtitle">{t('flowerSection.subtitle')}</p>
        </header>

        <div className="flower-grid">
          {FLOWERS.map((flower) => {
            const name = t(`flowers.${flower.id}.name`)
            const scientificName = t(`flowers.${flower.id}.scientificName`)
            const focusTag = t(`flowers.${flower.id}.focusTag`)
            const description = t(`flowers.${flower.id}.description`)
            const imageAlt = t(`flowers.${flower.id}.imageAlt`)

            return (
              <article
                key={flower.id}
                className="flower-card"
                onClick={() => handleSelectFlower(flower.id)}
              >
                <div className="flower-card__media">
                  <img
                    src={flower.image}
                    alt={imageAlt}
                    className="flower-card__image"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="flower-card__scrim" aria-hidden="true" />
                  <span className="flower-card__botanical">
                    {scientificName}
                  </span>
                </div>

                <div className="flower-card__body">
                  <div className="flower-card__top">
                    <h3 className="flower-card__title">{name}</h3>
                    <span className="flower-card__tag">{focusTag}</span>
                  </div>

                  <p className="flower-card__desc">{description}</p>

                  <div className="flower-card__footer">
                    <button
                      type="button"
                      className="btn btn-primary flower-card__btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSelectFlower(flower.id)
                      }}
                    >
                      <span>{t('flowerSection.exploreBtn', name)}</span>
                      <ArrowRightIcon size={17} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
