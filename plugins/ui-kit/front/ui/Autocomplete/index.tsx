import type React from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import type { AutocompleteOption, AutocompleteProps } from './interfaces'
import { AutocompleteOptionItem } from './Option'
import {
  AutocompleteClearStyled,
  AutocompleteControlStyled,
  AutocompleteInputStyled,
  AutocompleteLabelStyled,
  AutocompleteListStyled,
  AutocompleteStateStyled,
  AutocompleteStyled,
} from './index.styles'

/** Вариант вместе с заранее приведённым к нижнему регистру текстом для поиска. */
interface SearchableOption {
  readonly haystack: string
  readonly option: AutocompleteOption
}

/** Готовит вариант к поиску: строки приводится к нижнему регистру один раз. */
const toSearchableOption = (option: AutocompleteOption): SearchableOption => ({
  haystack:
    `${option.label}\n${option.value}\n${option.description ?? ''}`.toLowerCase(),
  option,
})

/** Выбирает значение из выпадающего списка с поиском по вариантам. */
export const Autocomplete: React.FC<AutocompleteProps> = ({
  options,
  value,
  onChange,
  label,
  placeholder,
  emptyText = 'Ничего не найдено',
  loadingText = 'Загрузка…',
  isLoading = false,
  disabled = false,
  id,
  describedBy,
}) => {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const listboxId = `${inputId}-listbox`
  const selected = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  )

  const searchableOptions = useMemo(
    () => options.map(toSearchableOption),
    [options],
  )

  const [query, setQuery] = useState(selected?.label ?? value ?? '')
  const [isOpen, setIsOpen] = useState(false)
  const [isFiltering, setIsFiltering] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isFiltering) {
      setQuery(selected?.label ?? value ?? '')
    }
  }, [isFiltering, selected?.label, value])

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase()

    if (!isFiltering || normalized.length === 0) {
      return options
    }

    return searchableOptions
      .filter((item) => item.haystack.includes(normalized))
      .map((item) => item.option)
  }, [isFiltering, options, query, searchableOptions])

  useEffect(() => {
    setActiveIndex(0)
  }, [filteredOptions.length, isOpen])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    /** Закрывает список при клике вне компонента. */
    const handlePointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
        setIsFiltering(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  /** Открывает список и показывает все доступные варианты при фокусе. */
  const handleFocus = useCallback((): void => {
    setIsOpen(true)
    setIsFiltering(false)
  }, [])

  /** Повторно открывает список при клике по уже сфокусированному полю. */
  const handleInputClick = useCallback((): void => {
    if (!isOpen) {
      setIsOpen(true)
      setIsFiltering(false)
    }
  }, [isOpen])

  /** Обновляет поисковую строку и включает фильтрацию списка. */
  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setQuery(event.target.value)
      setIsOpen(true)
      setIsFiltering(true)
    },
    [],
  )

  /** Выбирает вариант и закрывает выпадающий список. */
  const selectOption = useCallback(
    (option: AutocompleteOption): void => {
      onChange(option.value)
      setQuery(option.label)
      setIsFiltering(false)
      setIsOpen(false)
    },
    [onChange],
  )

  /** Очищает выбранное значение и поисковую строку. */
  const handleClear = useCallback((): void => {
    onChange(undefined)
    setQuery('')
    setIsFiltering(false)
    setIsOpen(true)
    inputRef.current?.focus()
  }, [onChange])

  /** Управляет выбором вариантов с клавиатуры. */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setIsOpen(true)
        setActiveIndex((current) =>
          filteredOptions.length === 0
            ? 0
            : (current + 1) % filteredOptions.length,
        )
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setIsOpen(true)
        setActiveIndex((current) =>
          filteredOptions.length === 0
            ? 0
            : (current - 1 + filteredOptions.length) % filteredOptions.length,
        )
        return
      }
      if (event.key === 'Enter') {
        const active = filteredOptions[activeIndex]
        if (isOpen && active !== undefined) {
          event.preventDefault()
          selectOption(active)
        }
        return
      }
      if (event.key === 'Escape') {
        setIsOpen(false)
        setIsFiltering(false)
        setQuery(selected?.label ?? value ?? '')
      }
    },
    [
      activeIndex,
      filteredOptions,
      isOpen,
      selectOption,
      selected?.label,
      value,
    ],
  )

  /** Закрывает список при потере фокуса без выбора. */
  const handleBlur = useCallback((): void => {
    window.setTimeout(() => {
      if (!rootRef.current?.contains(document.activeElement)) {
        setIsOpen(false)
        setIsFiltering(false)
        setQuery(selected?.label ?? value ?? '')
      }
    }, 0)
  }, [selected?.label, value])

  const activeOption = filteredOptions[activeIndex]
  const activeOptionId =
    activeOption === undefined ? undefined : `${inputId}-option-${activeIndex}`

  return (
    <AutocompleteStyled ref={rootRef}>
      {label === undefined ? null : (
        <AutocompleteLabelStyled htmlFor={inputId}>
          {label}
        </AutocompleteLabelStyled>
      )}
      <AutocompleteControlStyled>
        <AutocompleteInputStyled
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-describedby={describedBy}
          aria-expanded={isOpen}
          autoComplete="off"
          disabled={disabled}
          id={inputId}
          onBlur={handleBlur}
          onChange={handleInputChange}
          onClick={handleInputClick}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          ref={inputRef}
          role="combobox"
          value={query}
        />
        {value === undefined || disabled ? null : (
          <AutocompleteClearStyled
            aria-label="Очистить выбор"
            onClick={handleClear}
            type="button"
          >
            ×
          </AutocompleteClearStyled>
        )}
      </AutocompleteControlStyled>
      {isOpen ? (
        <AutocompleteListStyled id={listboxId} role="listbox">
          {isLoading ? (
            <AutocompleteStateStyled role="status">
              {loadingText}
            </AutocompleteStateStyled>
          ) : filteredOptions.length === 0 ? (
            <AutocompleteStateStyled>{emptyText}</AutocompleteStateStyled>
          ) : (
            filteredOptions.map((option, index) => (
              <AutocompleteOptionItem
                active={index === activeIndex}
                id={`${inputId}-option-${index}`}
                index={index}
                key={option.value}
                onActive={setActiveIndex}
                onSelect={selectOption}
                option={option}
                selected={option.value === value}
              />
            ))
          )}
        </AutocompleteListStyled>
      ) : null}
    </AutocompleteStyled>
  )
}
