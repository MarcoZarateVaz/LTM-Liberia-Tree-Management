import { Search, TreeDeciduous } from 'lucide-react'
import { useId, useState } from 'react'
import { useApp } from '../../app/context'
import type { Tree } from '../../models'

export function TreeLookup({ trees, choose }: { trees: Tree[]; choose: (tree: Tree) => void }) {
  const { t } = useApp()
  const [query, setQuery] = useState('')
  const fieldId = useId()
  const search = query.trim().toLowerCase()
  const matches = search ? trees.filter(tree => tree.id.toLowerCase().includes(search)) : trees
  const exact = search ? matches.find(tree => tree.id.toLowerCase() === search) : undefined

  return (
    <div className="field-lookup">
      <label className="field-label" htmlFor={fieldId}>{t('Tree ID', 'Identificador del árbol')}</label>
      <div className="field-search">
        <Search size={18} aria-hidden="true" />
        <input
          id={fieldId}
          className="input"
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key !== 'Enter') return
            const match = exact ?? (matches.length === 1 ? matches[0] : undefined)
            if (match) {
              event.preventDefault()
              choose(match)
            }
          }}
          placeholder={t('For example, LIB-0001', 'Por ejemplo, LIB-0001')}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      {matches.length ? (
        <div className="field-lookup-list">
          {matches.slice(0, search ? 6 : 3).map(tree => (
            <button className="field-record field-record-button" type="button" key={tree.id} onClick={() => choose(tree)}>
              <span className="field-record-icon"><TreeDeciduous size={18} aria-hidden="true" /></span>
              <span><strong>{tree.id}</strong><small>{tree.species} · {tree.sector}</small></span>
              <span className="field-choice-label">{t('Select', 'Elegir')}</span>
            </button>
          ))}
        </div>
      ) : <p className="field-empty" role="status">{t('No tree matches this ID.', 'Ningún árbol coincide con este identificador.')}</p>}
    </div>
  )
}
