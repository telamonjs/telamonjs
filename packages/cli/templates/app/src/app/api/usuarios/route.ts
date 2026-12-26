import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/auth'
import { MIN_PASSWORD_LENGTH } from '@/lib/password-policy'
import { hashPassword } from '@/password'
import { canGrant } from '@/rbac'

const createSchema = z.object({
  name: z.string().min(1),
  // Stored as the sign-in looks it up: `A@x.com` and `a@x.com` are one account
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  roleIds: z.array(z.string()).default([]),
  active: z.boolean().default(true),
})

const SORTABLE_FIELDS = new Set(['name', 'email', 'active', 'createdAt', 'updatedAt'])

const include = { roles: { select: { role: { select: { id: true, code: true, name: true } } } } }

function serialize({
  password: _password,
  roles,
  ...rest
}: Prisma.UserGetPayload<{ include: typeof include }>) {
  return { ...rest, roles: roles.map(({ role }) => role) }
}

/** ISO instant of a query param; anything else is ignored */
const instant = (value: string | null) => z.string().datetime().safeParse(value).data

export async function GET(request: NextRequest) {
  const currentUser = await requirePermission('users.read')
  if (currentUser instanceof NextResponse) return currentUser

  const { searchParams } = new URL(request.url)
  const page = Number(searchParams.get('page') ?? '1')
  const pageSize = Number(searchParams.get('pageSize') ?? '10')
  const search = searchParams.get('search') || undefined
  const sortByParam = searchParams.get('sortBy')
  const sortBy = sortByParam && SORTABLE_FIELDS.has(sortByParam) ? sortByParam : 'createdAt'
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc'

  const where: Prisma.UserWhereInput = {
    createdAt: { gte: instant(searchParams.get('createdAtFrom')), lte: instant(searchParams.get('createdAtTo')) },
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }),
  }

  const [data, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include,
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ])

  return NextResponse.json({
    data: data.map(serialize),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  })
}

export async function POST(request: NextRequest) {
  const currentUser = await requirePermission('users.write')
  if (currentUser instanceof NextResponse) return currentUser

  const parsed = createSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Invalid data' },
      { status: 400 }
    )
  }
  if (!(await canGrant(prisma, currentUser, { roleIds: parsed.data.roleIds }))) {
    return NextResponse.json({ message: 'You can only grant roles and permissions you hold' }, { status: 403 })
  }

  const { roleIds, password, ...data } = parsed.data
  const emailTaken = async () => (await prisma.user.findUnique({ where: { email: data.email } })) !== null
  const conflict = () => NextResponse.json({ message: 'This email is already in use' }, { status: 409 })
  if (await emailTaken()) return conflict()

  const usuario = await prisma.user
    .create({
      data: {
        ...data,
        password: await hashPassword(password),
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
      },
      include,
    })
    .catch(async (error: unknown) => {
      // Taken since the check above, by a request at the same time: the unique index refused this one
      if (await emailTaken()) return null
      throw error
    })
  if (!usuario) return conflict()

  return NextResponse.json(serialize(usuario), { status: 201 })
}
