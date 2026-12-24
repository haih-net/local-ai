import Prism from 'prismjs'

// Модули языков Lexical читают глобальный Prism при вычислении модуля,
// поэтому общий экземпляр инициализируется до их загрузки.
Prism.manual = true

const globals = globalThis as typeof globalThis & { Prism: typeof Prism }

globals.Prism = Prism
