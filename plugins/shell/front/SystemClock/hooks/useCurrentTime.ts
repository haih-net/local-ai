import { useEffect, useState } from 'react'

/** Возвращает текущее время и обновляет его каждые тридцать секунд. */
export const useCurrentTime = (): Date => {
  const [now, setNow] = useState<Date>(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  return now
}
