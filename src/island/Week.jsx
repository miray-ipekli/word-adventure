// The special week: the trading boat at the coast, and the card with its tasks and its present.
import { decorKind, WEEKLY } from '../lib/decor.js'
import { daysLeft } from '../lib/family.js'
import { useT } from '../lib/i18n.js'
import { TASK_COINS } from '../lib/village.js'
import { wonThemes } from '../lib/week.js'
import { Card, Coins } from './Island.jsx'
import { PresentCard } from './Wishes.jsx'
import { DecorPic } from './Shop.jsx'

const TASKS = {
  days: ['📅', 'Play on {n} different days'],
  session: ['✏️', 'Finish {n} lessons or reviews'],
  scene: ['🎭', 'Finish {n} stories or role-plays'],
  game: ['🎮', 'Play {n} mini games'],
  right: ['🎯', 'Give {n} right answers in mini games'],
}
const ONE = {
  scene: 'Finish a story or a role-play',
}

const taskText = (t, { what, goal }) => t(goal === 1 && ONE[what] ? ONE[what] : TASKS[what][1], { n: goal })

export function WeekCard({ profile, state, onClose, onQuests, onSay }) {
  const t = useT()
  const { theme, prize, tasks, won } = state
  const have = wonThemes(profile)
  return (
    <Card title={`⛵ ${t(theme.name)}`} onClose={onClose} className="is-week">
      <p className="muted">{t.plural(daysLeft(), 'The boat leaves today at midnight.', 'The boat stays for {n} more days.')}</p>
      <div className="shop-set">
        <DecorPic kind={prize.id} />
        <div>
          {won ? t('All done! This is yours:') : t('Finish the three tasks and get:')}{' '}
          <b lang="en">{prize.en}</b> <small lang="tr">{prize.tr}</small>
          <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(prize.en)}>
            🔊
          </button>
        </div>
      </div>
      <ul className="island-quests week-tasks">
        {tasks.map((x) => (
          <li key={x.what} className={x.done ? 'is-done' : ''}>
            <span aria-hidden="true">{x.done ? '✅' : TASKS[x.what][0]}</span>
            <div>
              <strong>{taskText(t, x)}</strong>
              <progress value={x.n} max={x.goal} aria-hidden="true" />
            </div>
            <span className="week-count tabular">
              {x.n}/{x.goal}
              <Coins n={`+${TASK_COINS}`} />
            </span>
          </li>
        ))}
      </ul>
      {!won && (
        <button type="button" className="btn btn-primary btn-block" onClick={onQuests}>
          <span aria-hidden="true">📋</span> {t("Today's quests")}
        </button>
      )}
      <h3>{t('Presents of the boat: {n} of {all}', { n: have.size, all: WEEKLY.length })}</h3>
      <ul className="week-shelf">
        {WEEKLY.map((d) => (
          <li key={d.id} className={have.has(d.week) ? '' : 'is-missing'} title={t.lang === 'tr' ? d.tr : d.en}>
            <DecorPic kind={d.id} />
          </li>
        ))}
      </ul>
      <p className="muted">{t('Did you miss a week? Its boat comes back later.')}</p>
    </Card>
  )
}

export function WeekWon({ theme, prize, ...props }) {
  const t = useT()
  return <PresentCard {...props} kind={prize.id} title={`⛵ ${t(theme.name)}`} text={t('You finished all three tasks! The boat brought this just for you.')} />
}

// The first row of the quest card.
export function WeekRow({ state, onOpen }) {
  const t = useT()
  const done = state.tasks.filter((x) => x.done).length
  return (
    <ul className="island-quests">
      <li>
        <span aria-hidden="true">⛵</span>
        <div>
          <strong>{t(state.theme.name)}</strong>
          <span className="muted">{state.won ? t('All done! The boat comes back on Monday.') : t('{n} of 3 tasks done. The present: {name}', { n: done, name: t.lang === 'tr' ? decorKind(state.prize.id).tr : state.prize.en })}</span>
        </div>
        <button type="button" className="btn btn-small" onClick={onOpen}>
          {t('Look')}
        </button>
      </li>
    </ul>
  )
}
