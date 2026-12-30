import { daysUntil } from '@/domain/program'

/** "1 piesă", "5 piese", "20 de piese" */
export function counted(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`
  const rest = n % 100
  return n === 0 || (rest > 0 && rest < 20) ? `${n} ${many}` : `${n} de ${many}`
}

/** How far a day is, counted from today */
export function awayFrom(days: number): string {
  if (days === 0) return 'azi'
  if (days === 1) return 'mâine'
  if (days === -1) return 'ieri'
  const count = counted(Math.abs(days), 'zi', 'zile')
  return days > 0 ? `peste ${count}` : `acum ${count}`
}

// The date has no time, so it is read and written in the same zone
const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('ro-RO', { ...options, timeZone: 'UTC' })
const near = format({ weekday: 'long', day: 'numeric', month: 'long' })
const far = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** "duminică, 3 ianuarie"; with the year when the day is more than half a year away */
export const dayName = (date: string, today: string): string =>
  (Math.abs(daysUntil(date, today)) > 180 ? far : near).format(new Date(`${date}T00:00:00Z`))

const monthOf = format({ month: 'long', year: 'numeric' })

/** "ianuarie 2027", for a month written AAAA-LL */
export const monthName = (month: string): string => monthOf.format(new Date(`${month}-01T00:00:00Z`))

export const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)
