/**
 * Модель автопрокрутки переписки диалога.
 *
 * Состояние описывает два независимых повода не следовать за новыми сообщениями:
 * мышь над зоной прокрутки (`pointerInside`) и отказ от следования после прокрутки
 * (`autoScroll`). Следование идёт, только когда включены оба условия.
 *
 * Ивенты:
 * - `pointerEnter` — мышь наведена на зону прокрутки переписки: следование
 *   останавливается, сценарий наведения начинается заново.
 * - `pointerLeave` — мышь ушла из зоны прокрутки: если во время наведения
 *   переписку не прокручивали, следование возобновляется; если прокручивали —
 *   остаётся выключенным до прокрутки до конца.
 * - `userScroll` — пользователь прокрутил переписку (колесо, полоса, клавиши):
 *   до конца — следование включается, иначе выключается; прокрутка во время
 *   наведения запоминается, чтобы не возобновлять следование после ухода мыши.
 * - `measure` — положение прокрутки изменилось без действия пользователя (новые
 *   сообщения, смена размера окна): обновляет видимость кнопки «вниз», но
 *   прокруткой пользователя не считается.
 * - `reset` — сменился диалог: следование включается заново.
 *
 * Сценарии:
 * 1. Навёл мышь, подержал, убрал — следование возобновляется.
 * 2. Навёл мышь, прокрутил вверх или вниз, убрал — следование остаётся
 *    выключенным до прокрутки до конца.
 * 3. Прокрутил вверх без наведения — следование выключено до прокрутки до конца.
 * 4. Прокрутил до конца вручную или кнопкой — следование включено.
 */

/** Состояние автопрокрутки переписки. */
export interface ChatScrollState {
  /** Следование за новыми сообщениями разрешено. */
  readonly autoScroll: boolean
  /** Мышь находится над зоной прокрутки переписки. */
  readonly pointerInside: boolean
  /** Переписку прокручивали, пока мышь была над зоной прокрутки. */
  readonly scrolledWhileHover: boolean
  /** Переписка прокручена до конца. */
  readonly atBottom: boolean
  /** Переписка не помещается целиком: есть что прокручивать. */
  readonly hasScroll: boolean
}

/** Ивенты автопрокрутки переписки. */
export type ChatScrollAction =
  | { readonly type: 'pointerEnter' }
  | { readonly type: 'pointerLeave' }
  | {
      readonly type: 'userScroll'
      readonly atBottom: boolean
      readonly hasScroll: boolean
    }
  | {
      readonly type: 'measure'
      readonly atBottom: boolean
      readonly hasScroll: boolean
    }
  | { readonly type: 'reset' }

/** Исходное состояние: переписка пуста, следование включено, мыши в зоне нет. */
export const initialChatScrollState: ChatScrollState = {
  autoScroll: true,
  pointerInside: false,
  scrolledWhileHover: false,
  atBottom: true,
  hasScroll: false,
}

/** Переводит состояние автопрокрутки на ивент; чистая функция без обращений к DOM. */
export const chatScrollReducer = (
  state: ChatScrollState,
  action: ChatScrollAction,
): ChatScrollState => {
  switch (action.type) {
    case 'pointerEnter':
      return { ...state, pointerInside: true, scrolledWhileHover: false }

    case 'pointerLeave':
      return {
        ...state,
        pointerInside: false,
        scrolledWhileHover: false,
        // прокрутка во время наведения не даёт следованию возобновиться,
        // кроме случая, когда переписка прокручена до конца
        autoScroll: state.scrolledWhileHover
          ? state.atBottom
          : state.autoScroll,
      }

    case 'userScroll':
      return {
        ...state,
        atBottom: action.atBottom,
        hasScroll: action.hasScroll,
        autoScroll: action.atBottom,
        scrolledWhileHover: state.pointerInside
          ? true
          : state.scrolledWhileHover,
      }

    case 'measure':
      if (
        state.atBottom === action.atBottom &&
        state.hasScroll === action.hasScroll
      ) {
        return state
      }

      return {
        ...state,
        atBottom: action.atBottom,
        hasScroll: action.hasScroll,
      }

    case 'reset':
      return { ...state, autoScroll: true, scrolledWhileHover: false }
  }
}
