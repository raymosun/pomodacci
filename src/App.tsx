import { useState, useEffect, useCallback } from 'react'
import './App.css'

type SessionType = 'work' | 'break'

function App() {
  // Settings
  const [maxWorkMinutes, setMaxWorkMinutes] = useState(25)
  const [maxBreakMinutes, setMaxBreakMinutes] = useState(5)
  const [isConfigured, setIsConfigured] = useState(false)

  // Timer state
  const [sessionType, setSessionType] = useState<SessionType>('work')
  const [timeLeft, setTimeLeft] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [fibIndex, setFibIndex] = useState(0)
  
  // Fibonacci sequence
  const [fibSequence, setFibSequence] = useState<number[]>([1, 1])

  // Generate Fibonacci sequence up to max values
  const generateFibSequence = (maxWork: number, maxBreak: number) => {
    const fib = [1, 1]
    const maxVal = Math.max(maxWork, maxBreak)
    
    while (true) {
      const next = fib[fib.length - 1] + fib[fib.length - 2]
      if (next > maxVal) break
      fib.push(next)
    }
    
    // Add the max values themselves if not already in sequence
    if (fib[fib.length - 1] < maxWork) {
      fib.push(maxWork)
    }
    if (fib[fib.length - 1] < maxBreak && maxBreak !== maxWork) {
      fib.push(maxBreak)
    }
    
    return fib
  }

  // Get current session duration based on Fibonacci sequence
  const getCurrentDuration = () => {
    const sequence = fibSequence
    const index = Math.min(fibIndex, sequence.length - 1)
    const fibValue = sequence[index]
    
    if (sessionType === 'work') {
      return Math.min(fibValue, maxWorkMinutes)
    } else {
      return Math.min(fibValue, maxBreakMinutes)
    }
  }

  // Calculate progress percentage
  const getProgress = () => {
    if (!isConfigured) return 0
    const totalSeconds = getCurrentDuration() * 60
    const elapsed = totalSeconds - timeLeft
    return (elapsed / totalSeconds) * 100
  }

  // Play notification sound
  const playSound = useCallback(() => {
    // Create a simple beep using Web Audio API
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const audioContext = new AudioContextClass()
    const oscillator = audioContext.createOscillator()
    const gainNode = audioContext.createGain()
    
    oscillator.connect(gainNode)
    gainNode.connect(audioContext.destination)
    
    oscillator.frequency.value = 800
    oscillator.type = 'sine'
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5)
    
    oscillator.start(audioContext.currentTime)
    oscillator.stop(audioContext.currentTime + 0.5)
  }, [])

  // Switch between work and break
  const switchSession = useCallback(() => {
    const newSessionType: SessionType = sessionType === 'work' ? 'break' : 'work'
    const newFibIndex = sessionType === 'work' ? fibIndex : fibIndex + 1
    
    setSessionType(newSessionType)
    setFibIndex(newFibIndex)
    
    const sequence = fibSequence
    const index = Math.min(newFibIndex, sequence.length - 1)
    const fibValue = sequence[index]
    
    const duration = newSessionType === 'work' 
      ? Math.min(fibValue, maxWorkMinutes)
      : Math.min(fibValue, maxBreakMinutes)
    
    setTimeLeft(duration * 60)
  }, [sessionType, fibIndex, fibSequence, maxWorkMinutes, maxBreakMinutes])

  // Timer countdown
  useEffect(() => {
    if (!isRunning || timeLeft <= 0) return

    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Session ended
          playSound()
          switchSession()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [isRunning, timeLeft, playSound, switchSession])

  // Start configuration
  const handleStart = () => {
    const fib = generateFibSequence(maxWorkMinutes, maxBreakMinutes)
    setFibSequence(fib)
    setIsConfigured(true)
    setFibIndex(0)
    setSessionType('work')
    setTimeLeft(Math.min(fib[0], maxWorkMinutes) * 60)
    setIsRunning(true)
  }

  // Pause/Resume
  const togglePause = () => {
    setIsRunning(!isRunning)
  }

  // Skip to next session
  const handleSkip = () => {
    if (!isConfigured) return
    playSound()
    switchSession()
  }

  // Reset
  const handleReset = () => {
    setIsRunning(false)
    setIsConfigured(false)
    setFibIndex(0)
    setSessionType('work')
    setTimeLeft(0)
  }

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div className="app">
      <div className="container">
        <h1>🍅 Pomodacci</h1>

        <div className="main-box">
          {/* Timer Display */}
          <div className="timer-box">
            <div className="timer-header">
              <div className="header-left">
                <span className="session-number">
                  {isConfigured ? `Session ${fibIndex + 1}` : "Session --"}
                </span>
              </div>
              <div className="header-center">
                <div
                  className={`session-type ${
                    isConfigured ? sessionType : "ready"
                  }`}
                >
                  {!isConfigured && "Ready to Focus"}
                  {isConfigured && sessionType === "work" && "💼 Work"}
                  {isConfigured && sessionType === "break" && "☕ Break"}
                </div>
              </div>
              <div className="header-right">
                <span className="session-length">
                  {isConfigured ? `${getCurrentDuration()} min` : "-- min"}
                </span>
              </div>
            </div>

            <div
              className={`time-display ${!isConfigured ? "placeholder" : ""}`}
            >
              {isConfigured ? formatTime(timeLeft) : "00:00"}
            </div>

            {/* Progress Bar */}
            <div className="progress-container">
              <div
                className={`progress-bar ${isConfigured ? sessionType : ""}`}
                style={{ width: `${getProgress()}%` }}
              />
            </div>
          </div>

          {/* Controls */}
          <div className="controls">
            <button
              className="control-btn start"
              onClick={isConfigured ? togglePause : handleStart}
              disabled={
                !isConfigured && (maxWorkMinutes <= 0 || maxBreakMinutes <= 0)
              }
            >
              {!isConfigured && "▶ Start"}
              {isConfigured && isRunning && "⏸ Pause"}
              {isConfigured && !isRunning && "▶ Resume"}
            </button>
            <button
              className="control-btn skip"
              onClick={handleSkip}
              disabled={!isConfigured}
            >
              ⏭ Skip
            </button>
            <button className="control-btn reset" onClick={handleReset}>
              🔄 Reset
            </button>
          </div>

          {/* Configuration */}
          <div className="config-section">
            <div className="input-row">
              <div className="input-group">
                <label>Final Work (min)</label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={maxWorkMinutes}
                  onChange={(e) => setMaxWorkMinutes(Number(e.target.value))}
                  disabled={isConfigured}
                />
              </div>

              <div className="input-group">
                <label>Final Break (min)</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={maxBreakMinutes}
                  onChange={(e) => setMaxBreakMinutes(Number(e.target.value))}
                  disabled={isConfigured}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="footer-info">
          <p className="tagline">
            🌱 Build focus naturally with the Fibonacci sequence!
          </p>
          <p className="description">
            Start small, grow strong. Your sessions progressively lengthen (1,
            1, 2, 3, 5, 8, 13...) until reaching your max, letting you ease into
            deep work instead of jumping straight to 25-minute sprints.
          </p>
        </div>
      </div>
    </div>
  );
}

export default App
