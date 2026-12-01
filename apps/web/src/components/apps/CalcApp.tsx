import { useState } from 'react'

type Operator = '+' | '-' | '*' | '/' | null

export function CalcApp() {
  const [display, setDisplay] = useState('0')
  const [stored, setStored] = useState<number | null>(null)
  const [operator, setOperator] = useState<Operator>(null)
  const [resetNext, setResetNext] = useState(false)

  function inputDigit(digit: string) {
    if (resetNext || display === '0') {
      setDisplay(digit === '.' ? '0.' : digit)
      setResetNext(false)
      return
    }
    if (digit === '.' && display.includes('.')) return
    setDisplay(display + digit)
  }

  function applyOperation(op: Operator) {
    const current = Number(display)
    if (stored === null) {
      setStored(current)
    } else if (operator && !resetNext) {
      const result = compute(stored, current, operator)
      setStored(result)
      setDisplay(String(result))
    }
    setOperator(op)
    setResetNext(true)
  }

  function handleEquals() {
    if (stored === null || !operator) return
    const result = compute(stored, Number(display), operator)
    setDisplay(String(result))
    setStored(null)
    setOperator(null)
    setResetNext(true)
  }

  function clearAll() {
    setDisplay('0')
    setStored(null)
    setOperator(null)
    setResetNext(false)
  }

  const keys = [
    ['C', '⌫', '/', '*'],
    ['7', '8', '9', '-'],
    ['4', '5', '6', '+'],
    ['1', '2', '3', '='],
    ['0', '.'],
  ]

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#1e1e1e] p-6">
      <div className="w-full max-w-xs overflow-hidden rounded-lg border border-white/10 bg-[#282828] p-4 shadow-xl">
        <div className="mb-4 rounded bg-black/40 px-3 py-4 text-right font-mono text-2xl text-foreground truncate">
          {display}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {keys.flat().map((key) => {
            const isOp = ['+', '-', '*', '/', '='].includes(key)
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'C') clearAll()
                  else if (key === '⌫') setDisplay(display.length > 1 ? display.slice(0, -1) : '0')
                  else if (key === '=') handleEquals()
                  else if (key === '+' || key === '-' || key === '*' || key === '/')
                    applyOperation(key)
                  else inputDigit(key)
                }}
                className={`rounded-md py-3 text-sm font-medium transition cursor-pointer ${
                  key === '0' ? 'col-span-2' : ''
                } ${
                  key === '='
                    ? 'bg-ub-orange text-white hover:bg-ub-orange/85'
                    : isOp
                      ? 'bg-white/15 hover:bg-white/25'
                      : 'bg-white/5 hover:bg-white/15'
                }`}
              >
                {key}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function compute(a: number, b: number, op: Exclude<Operator, null>) {
  switch (op) {
    case '+':
      return Number((a + b).toFixed(8))
    case '-':
      return Number((a - b).toFixed(8))
    case '*':
      return Number((a * b).toFixed(8))
    case '/':
      return b === 0 ? 0 : Number((a / b).toFixed(8))
  }
}
