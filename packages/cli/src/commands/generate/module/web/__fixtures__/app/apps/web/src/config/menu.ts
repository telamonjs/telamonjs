import type { MenuItem } from '@telamonjs/ui'
import { msg } from '@telamonjs/ui/i18n'

export const menuConfig: MenuItem[] = [
  {
    id: 'dashboard',
    type: 'single',
    title: 'Dashboard',
    href: '/admin',
    icon: 'LayoutDashboard',
  },
  {
    id: 'registry',
    type: 'group',
    title: msg('nav.registry'),
    icon: 'Database',
    children: [
    ],
  },
  {
    id: 'admin-group',
    type: 'group',
    title: msg('nav.administration'),
    icon: 'Settings',
    children: [
      {
        id: 'usuarios',
        type: 'single',
        title: msg('nav.users'),
        href: '/admin/usuarios',
        icon: 'Users',
        permission: 'users.read',
      },
    ],
  },
]
