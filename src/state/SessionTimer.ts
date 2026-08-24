const SESSION_KEY = 'lillis-einhorn-session-timer'

interface StoredTimer {
  minutes: number
  deadline: number
}

export function getSessionDeadline(minutes: number, now = Date.now()): number | null {
  if (minutes === 0) {
    clearSessionTimer()
    return null
  }
  const stored = readTimer()
  if (stored?.minutes === minutes) return stored.deadline

  const deadline = now + minutes * 60_000
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ minutes, deadline } satisfies StoredTimer))
  return deadline
}

export function isSessionExpired(deadline: number | null, now = Date.now()): boolean {
  return deadline !== null && now >= deadline
}

export function clearSessionTimer(): void {
  sessionStorage.removeItem(SESSION_KEY)
}

function readTimer(): StoredTimer | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    if (
      typeof value === 'object' &&
      value !== null &&
      'minutes' in value &&
      'deadline' in value &&
      typeof value.minutes === 'number' &&
      typeof value.deadline === 'number'
    ) {
      return { minutes: value.minutes, deadline: value.deadline }
    }
  } catch {
    // A damaged session record starts a fresh timer.
  }
  return null
}