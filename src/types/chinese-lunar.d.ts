declare module 'chinese-lunar' {
  export interface LunarDate {
    year: number
    month: number
    day: number
    hour?: number
    minute?: number
    second?: number
    isLeap?: boolean
  }

  const Lunar: {
    solarToLunar(date: Date): LunarDate
    lunarToSolar(date: LunarDate): Date
    format(date: LunarDate, pattern: string): string
  }

  export default Lunar
}
