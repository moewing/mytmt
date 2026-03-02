import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem('pomo-theme') !== 'light'
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
    localStorage.setItem('pomo-theme', isDark ? 'dark' : 'light')
  }, [isDark])

  const toggle = () => {
    document.documentElement.classList.add('theme-transitioning')
    setIsDark(d => !d)
    setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 500)
  }

  return (
    <ThemeContext.Provider value={{ isDark, toggle }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
