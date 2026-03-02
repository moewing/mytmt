import { ThemeProvider } from './ThemeContext'
import PomodoroTimer from './PomodoroTimer'
import './index.css'

export default function App() {
  return (
    <ThemeProvider>
      <PomodoroTimer />
    </ThemeProvider>
  )
}
