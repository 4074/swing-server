// @ts-expect-error chinese-lunar does not ship TypeScript declarations
import LunarRaw from 'chinese-lunar'

export interface LunarDate {
  year: number
  month: number
  day: number
  hour?: number
  minute?: number
  second?: number
  isLeap?: boolean
}

export interface LunarApi {
  solarToLunar(date: Date): LunarDate
  lunarToSolar(date: LunarDate): Date
  format(date: LunarDate, pattern: string): string
}

const Lunar = LunarRaw as LunarApi

export default Lunar
