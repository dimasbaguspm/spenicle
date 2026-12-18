import { useNavigate, useRouter, useRouterState } from '@tanstack/react-router'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import {
  addDrawerParams,
  drawerFromSearchStr,
  hasDrawerParams,
  stripDrawerParams,
  type DrawerKind,
  type DrawerState,
} from '@/shared/lib/drawer-router'

const pushedFlag = 'spenicleDrawerPushed'

type DrawerSlotControls = {
  open: boolean
  onOpenChange: (open: boolean) => void
  finalFocusEl: () => HTMLElement | null
}

type DrawerSlot = {
  key: string
  render: (controls: DrawerSlotControls) => ReactNode
}

type DrawerStore = {
  slots: Map<string, DrawerSlot>
  listeners: Set<() => void>
  version: number
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => number
  register: (slot: DrawerSlot) => void
  unregister: (key: string) => void
}

function createDrawerStore(): DrawerStore {
  const slots = new Map<string, DrawerSlot>()
  const listeners = new Set<() => void>()
  let version = 0

  const emit = () => {
    version += 1
    for (const listener of listeners) {
      listener()
    }
  }

  return {
    slots,
    listeners,
    get version() {
      return version
    },
    subscribe: (listener) => {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => version,
    register: (slot) => {
      slots.set(slot.key, slot)
      emit()
    },
    unregister: (key) => {
      if (slots.delete(key)) {
        emit()
      }
    },
  }
}

type DrawerRouterValue = {
  active: DrawerState | undefined
  openDrawer: (kind: DrawerKind, drawerId: string) => void
  closeDrawer: () => void
  isOpen: (kind: DrawerKind, drawerId: string) => boolean
  register: (slot: DrawerSlot) => void
  unregister: (key: string) => void
}

const DrawerRouterContext = createContext<DrawerRouterValue | undefined>(undefined)

export function useDrawerRouter(): DrawerRouterValue {
  const value = useContext(DrawerRouterContext)

  if (value === undefined) {
    throw new Error('useDrawerRouter is only available inside <DrawerRouterProvider>')
  }

  return value
}

/** Page-owned drawer content, registered while its screen is mounted. */
export function useDrawerSlot({
  kind,
  drawerId,
  render,
}: {
  kind: DrawerKind
  drawerId: string
  render: (controls: DrawerSlotControls) => ReactNode
}): void {
  const { register, unregister } = useDrawerRouter()
  const key = `${kind}:${drawerId}`

  useLayoutEffect(() => {
    register({ key, render })
  })

  useEffect(
    () => () => {
      unregister(key)
    },
    [key, unregister],
  )
}

/**
 * The URL is the drawer: `drawer` names the sheet, `drawerId` names the screen or entity it
 * belongs to, and the screen registers what that pair renders. Opening pushes one history entry
 * so Back closes the drawer; applying a filter replaces it without leaving a duplicate.
 */
export function DrawerRouterProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const navigate = useNavigate()
  const searchStr = useRouterState({ select: (state) => state.location.searchStr })
  const active = useMemo(() => drawerFromSearchStr(searchStr), [searchStr])
  const [store] = useState(createDrawerStore)
  const opener = useRef<HTMLElement | null>(null)
  const getFinalFocus = useCallback(() => opener.current ?? document.getElementById('content'), [])

  const openDrawer = useCallback(
    (kind: DrawerKind, drawerId: string) => {
      if (document.activeElement instanceof HTMLElement) {
        opener.current = document.activeElement
      }

      void navigate({
        search: (prev: Record<string, unknown>) =>
          addDrawerParams(prev, { drawer: kind, drawerId }),
        state: (prev: Record<string, unknown>) => ({ ...prev, [pushedFlag]: true }),
        viewTransition: false,
      } as never)
    },
    [navigate],
  )

  const closeDrawer = useCallback(() => {
    const state = router.state.location.state as unknown as Record<string, unknown> | undefined

    if (state?.[pushedFlag] === true) {
      router.history.back()
      return
    }

    void navigate({
      search: (prev: Record<string, unknown>) => stripDrawerParams(prev),
      replace: true,
      viewTransition: false,
    } as never)
  }, [navigate, router])

  const isOpen = useCallback(
    (kind: DrawerKind, drawerId: string) => active?.drawer === kind && active.drawerId === drawerId,
    [active],
  )

  const invalid = hasDrawerParams(searchStr) && active === undefined

  useEffect(() => {
    if (!invalid) {
      return
    }

    void navigate({
      search: (prev: Record<string, unknown>) => stripDrawerParams(prev),
      replace: true,
      viewTransition: false,
    } as never)
  }, [invalid, navigate])

  const value = useMemo<DrawerRouterValue>(
    () => ({
      active,
      openDrawer,
      closeDrawer,
      isOpen,
      register: store.register,
      unregister: store.unregister,
    }),
    [active, closeDrawer, isOpen, openDrawer, store],
  )

  return (
    <DrawerRouterContext.Provider value={value}>
      {children}
      <DrawerRouterHost store={store} getFinalFocus={getFinalFocus} />
    </DrawerRouterContext.Provider>
  )
}

function DrawerRouterHost({
  store,
  getFinalFocus,
}: {
  store: DrawerStore
  getFinalFocus: () => HTMLElement | null
}) {
  const { active, closeDrawer } = useDrawerRouter()
  useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)

  const activeKey = active === undefined ? null : `${active.drawer}:${active.drawerId}`
  const [lastKey, setLastKey] = useState<string | null>(null)

  if (activeKey !== null && activeKey !== lastKey) {
    setLastKey(activeKey)
  }

  const key = activeKey ?? lastKey
  const slot = key === null ? undefined : store.slots.get(key)

  if (slot === undefined) {
    return null
  }

  return (
    <>
      {slot.render({
        open: activeKey === key,
        onOpenChange: (next) => {
          if (!next) {
            closeDrawer()
          }
        },
        finalFocusEl: getFinalFocus,
      })}
    </>
  )
}
