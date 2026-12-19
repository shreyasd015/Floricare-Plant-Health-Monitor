import { useNavigate } from 'react-router-dom'
import { FLOWERS } from '../data/flowers'
import { ArrowRightIcon } from './Icons'
import './FlowerSelection.css'

export default function FlowerSelection() {
  const navigate = useNavigate()

  const handleSelectFlower = (flowerId) => {
    navigate(`/flower/${flowerId}`)
  }

  return (
    <section id="choose-flower" className="flower-section">
      <div className="container">
        <header className="flower-section__header">
          <span className="section-eyebrow">Crop Intelligence</span>
          <h2 className="section-heading">Choose Your Flower</h2>
          <p className="section-subtitle">
            Select the flower you want to monitor and care for.
          </p>
        </header>

        <div className="flower-grid">
          {FLOWERS.map((flower) => (
            <article
              key={flower.id}
              className="flower-card"
              onClick={() => handleSelectFlower(flower.id)}
            >
              <div className="flower-card__media">
                <img
                  src={flower.image}
                  alt={flower.imageAlt}
                  className="flower-card__image"
                  loading="lazy"
                  decoding="async"
                />
                <div className="flower-card__scrim" aria-hidden="true" />
                <span className="flower-card__botanical">
                  {flower.scientificName}
                </span>
              </div>

              <div className="flower-card__body">
                <div className="flower-card__top">
                  <h3 className="flower-card__title">{flower.name}</h3>
                  <span className="flower-card__tag">{flower.focusTag}</span>
                </div>

                <p className="flower-card__desc">{flower.description}</p>

                <div className="flower-card__footer">
                  <button
                    type="button"
                    className="btn btn-primary flower-card__btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSelectFlower(flower.id)
                    }}
                  >
                    <span>Explore {flower.name}</span>
                    <ArrowRightIcon size={17} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
