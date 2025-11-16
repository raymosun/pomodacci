# 🍅 Pomodacci - Fibonacci Pomodoro Timer

A unique twist on the classic Pomodoro technique! Pomodacci uses the Fibonacci sequence to progressively increase work and break session lengths, helping you build focus momentum naturally.

## ✨ Features

- **Fibonacci Progression**: Sessions start at 1 minute and grow following the Fibonacci sequence (1, 1, 2, 3, 5, 8, 13, 21...)
- **Customizable Max Times**: Set your own maximum work and break durations
- **Smart Capping**: Once sessions reach your max time, they stay at that length like a traditional Pomodoro timer
- **Sound Notifications**: Audio alert when each session ends
- **Pause/Resume**: Take control when you need to
- **Reset Anytime**: Start fresh whenever you want
- **Dark Theme**: Easy on the eyes for long work sessions
- **Start-at Slider**: Jump straight to any reachable Fibonacci session length (non-linear ticks)

## 🚀 Getting Started

### Prerequisites

- Node.js 20+ 
- Yarn

### Installation

```bash
# Install dependencies
yarn install
```

### Development

```bash
# Start the development server
yarn dev
```

Then open your browser to the URL shown in the terminal (typically `http://localhost:5173`).

### Build

```bash
# Build for production
yarn build
```

## 🎯 How It Works

1. Set your maximum work time (e.g., 25 minutes)
2. Set your maximum break time (e.g., 5 minutes)
3. Click "Start Timer"
4. Work through sessions that grow by the Fibonacci sequence:
   - Session 1: 1 min work → 1 min break
   - Session 2: 1 min work → 1 min break
   - Session 3: 2 min work → 2 min break
   - Session 4: 3 min work → 3 min break
   - Session 5: 5 min work → 5 min break
   - ...and so on until reaching your max values

## 🛠️ Tech Stack

- **Vite** - Lightning fast build tool
- **React 18** - UI library
- **TypeScript** - Type safety
- **Plain CSS** - Simple, clean styling with a dark theme

## 📝 License

MIT

---

Built with ❤️ for productive developers

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
