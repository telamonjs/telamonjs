import { describe, expect, it } from 'vitest'
import { assertValidModule, validateModule, type ModuleIssue } from './validate.js'

/** A valid definition exercising every field type; each test breaks one thing. */
function base(): Record<string, unknown> {
  return {
    name: 'communities',
    model: 'Community',
    label: { one: 'Comunidade', other: 'Comunidades' },
    display: 'name',
    fields: {
      territory: { type: 'ref', module: 'territories', label: 'Território' },
      name: { type: 'text', label: 'Nome', maxLength: 120 },
      kind: { type: 'enum', label: 'Tipo', values: { settlement: 'Assentamento', other: 'Outro' }, default: 'other' },
      state: { type: 'text', label: 'UF', pattern: '^[A-Z]{2}$', transform: 'upper' },
      foundedOn: { type: 'date', label: 'Fundação', optional: true, default: '2024-02-29' },
      active: { type: 'boolean', label: 'Ativa', default: true },
      families: { type: 'int', label: 'Famílias', default: 0, min: 0, max: 5000 },
      area: { type: 'decimal', label: 'Área', precision: 10, scale: 4, min: 0 },
      startsAt: { type: 'datetime', label: 'Início', optional: true },
      settings: { type: 'json', label: 'Configurações', optional: true },
      tags: { type: 'enum', label: 'Marcadores', multiple: true, values: { river: 'Rio', road: 'Estrada' }, default: ['river'] },
      budget: { type: 'money', label: 'Orçamento', currency: 'EUR', min: 0, max: 100000000, default: 0 },
      latitude: { type: 'coordinate', axis: 'lat', optional: true, label: 'Latitude' },
      longitude: { type: 'coordinate', axis: 'lng', optional: true, label: 'Longitude', hidden: ['list'] },
    },
    unique: [{ fields: ['territory', 'name'], message: 'Já existe' }],
    list: {
      columns: ['name', 'territory', 'kind'],
      search: ['name', 'state'],
      sort: { by: 'name', order: 'asc' },
      filters: ['territory', 'kind'],
    },
    detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }] },
    permissions: { read: 'communities.read', write: 'communities.write' },
    menu: { icon: 'Home', group: 'registry', order: 20 },
    color: 'teal',
    view: { stats: ['families', 'budget', 'foundedOn', 'kind'] },
    own: ['page.tsx'],
    meta: { scope: 'tenant' },
  }
}

const opts = { modules: ['communities', 'territories', 'projects'] }

/** Applies `edit` to a fresh valid definition and returns the issues. */
function issuesOf(edit: (d: Record<string, any>) => void, options: Parameters<typeof validateModule>[1] = opts): ModuleIssue[] {
  const d = base()
  edit(d)
  return validateModule(d, options)
}

function expectIssue(edit: (d: Record<string, any>) => void, path: string, message: RegExp, options?: Parameters<typeof validateModule>[1]) {
  const issues = issuesOf(edit, options)
  expect(issues, JSON.stringify(issues)).toContainEqual({ path, message: expect.stringMatching(message) })
}

describe('validateModule', () => {
  describe('valid definitions', () => {
    it('accepts a definition using every field type and every section', () => {
      expect(validateModule(base(), opts)).toEqual([])
    })

    it('accepts the minimal shape (name, model, label, fields)', () => {
      expect(
        validateModule({ name: 'tags', model: 'Tag', label: { one: 'Tag', other: 'Tags' }, fields: { name: { type: 'text', label: 'Nome' } } }),
      ).toEqual([])
    })

    it('accepts a ref to a hand-written parent that names model, client and display', () => {
      expect(
        issuesOf(d => {
          d.fields.owner = { type: 'ref', module: 'users', label: 'Dono', model: 'User', client: 'usersClient', display: 'name' }
        }),
      ).toEqual([])
    })

    it('skips the unknown-ref check when no module list is given', () => {
      expect(issuesOf(d => (d.fields.territory.module = 'elsewhere'), {})).toEqual([])
    })

    it('accepts a sub-resource whose parent field is a filter', () => {
      expect(
        issuesOf(d => {
          d.parent = { field: 'territory', tab: { label: 'Comunidades', order: 30 }, standalone: false }
        }),
      ).toEqual([])
    })
  })

  describe('top level', () => {
    it('refuses a non-object definition', () => {
      expect(validateModule(null)).toEqual([{ path: '', message: expect.stringMatching(/must be an object/) }])
    })

    it('refuses an unknown key (typo guard)', () => {
      expectIssue(d => (d.filds = {}), 'filds', /unknown key "filds"/)
    })

    it('requires a kebab-case name', () => {
      expectIssue(d => (d.name = 'Communities'), 'name', /kebab-case/)
      expectIssue(d => delete d.name, 'name', /required/)
    })

    it('requires a PascalCase model', () => {
      expectIssue(d => (d.model = 'community'), 'model', /PascalCase/)
    })

    it('requires label.one and label.other', () => {
      expectIssue(d => (d.label = 'Comunidade'), 'label', /\{ one, other \}/)
      expectIssue(d => (d.label = { one: 'Comunidade' }), 'label.other', /non-empty string/)
    })

    it('label.new (the create title) is optional, a non-empty string when set; other label keys are typos', () => {
      expect(issuesOf(d => (d.label = { one: 'Comunidade', other: 'Comunidades', new: 'Nova comunidade' }))).toEqual([])
      expectIssue(d => (d.label = { one: 'Comunidade', other: 'Comunidades', new: '' }), 'label.new', /non-empty string/)
      expectIssue(d => (d.label = { one: 'Comunidade', other: 'Comunidades', neww: 'x' }), 'label.neww', /unknown key "neww"/)
    })

    it('label.counter (the noun of the list counter) is optional, { one, other } when set', () => {
      const label = { one: 'Vitrine', other: 'Vitrine' }
      expect(issuesOf(d => (d.label = { ...label, counter: { one: 'item', other: 'itens' } }))).toEqual([])
      expectIssue(d => (d.label = { ...label, counter: 'itens' }), 'label.counter', /\{ one, other \}/)
      expectIssue(d => (d.label = { ...label, counter: { one: 'item' } }), 'label.counter', /\{ one, other \}/)
      expectIssue(d => (d.label = { ...label, counter: { one: 'item', other: 'itens', zero: 'x' } }), 'label.counter', /\{ one, other \}/)
    })

    it('requires display to name a field', () => {
      expectIssue(d => (d.display = 'title'), 'display', /"title" is not a field/)
    })
  })

  describe('fields', () => {
    it('requires at least one field', () => {
      expectIssue(d => (d.fields = {}), 'fields', /at least one field/)
    })

    it('refuses an unknown type and lists the valid ones', () => {
      expectIssue(d => (d.fields.name.type = 'select'), 'fields.name.type', /unknown type "select".*text, date, datetime, boolean, int, decimal, money, coordinate, enum, json, ref/)
    })

    it('refuses reserved names, including the ones a preset adds', () => {
      expectIssue(d => (d.fields.id = { type: 'text', label: 'Id' }), 'fields.id', /reserved/)
      expectIssue(d => (d.fields.createdAt = { type: 'date', label: 'Criado' }), 'fields.createdAt', /reserved/)
      expectIssue(d => (d.fields.tenantId = { type: 'text', label: 'T' }), 'fields.tenantId', /reserved/, { ...opts, reserved: ['tenantId'] })
    })

    it('refuses a name that is not a camelCase identifier', () => {
      expectIssue(d => (d.fields['first-name'] = { type: 'text', label: 'Nome' }), 'fields.first-name', /camelCase/)
    })

    it('refuses a field that duplicates the column of a ref', () => {
      expectIssue(d => (d.fields.territoryId = { type: 'text', label: 'X' }), 'fields.territoryId', /duplicates the column of ref "territory"/)
    })

    it('refuses a ref whose column would be reserved', () => {
      expectIssue(d => (d.fields.tenant = { type: 'ref', module: 'territories', label: 'T' }), 'fields.tenant', /column "tenantId" is reserved/, { ...opts, reserved: ['tenantId'] })
    })

    it('requires a label', () => {
      expectIssue(d => delete d.fields.name.label, 'fields.name.label', /non-empty string/)
    })

    it('refuses a key that does not belong to the type', () => {
      expectIssue(d => (d.fields.name.axis = 'lat'), 'fields.name', /unknown key "axis" for a text field/)
    })

    it('checks the common keys', () => {
      expectIssue(d => (d.fields.name.optional = 'yes'), 'fields.name.optional', /boolean/)
      expectIssue(d => (d.fields.name.hidden = ['detail']), 'fields.name.hidden', /'list' \| 'form'/)
    })

    it('text: pattern must compile, transform upper|lower, maxLength positive', () => {
      expectIssue(d => (d.fields.state.pattern = '[A-Z'), 'fields.state.pattern', /not a valid regular expression/)
      expectIssue(d => (d.fields.state.transform = 'title'), 'fields.state.transform', /'upper' \| 'lower'/)
      expectIssue(d => (d.fields.name.maxLength = 0), 'fields.name.maxLength', /positive integer/)
    })

    it('date: default must be a real YYYY-MM-DD day', () => {
      expectIssue(d => (d.fields.foundedOn.default = '2026-02-30'), 'fields.foundedOn.default', /YYYY-MM-DD/)
    })

    it('boolean and int: default of the right type', () => {
      expectIssue(d => (d.fields.active.default = 'true'), 'fields.active.default', /boolean/)
      expectIssue(d => (d.fields.families.default = 1.5), 'fields.families.default', /int4/)
      expectIssue(d => (d.fields.families.default = 2 ** 31), 'fields.families.default', /int4/)
    })

    it('int, decimal and money: min and max of the type, min ≤ max, default inside', () => {
      expectIssue(d => (d.fields.families.min = 0.5), 'fields.families.min', /int4/)
      expectIssue(d => (d.fields.families.max = 2 ** 31), 'fields.families.max', /int4/)
      expectIssue(d => (d.fields.families.min = 6000), 'fields.families.min', /greater than max/)
      expectIssue(d => (d.fields.families.default = 6000), 'fields.families.default', /between min and max/)
      expectIssue(d => (d.fields.area.min = '0'), 'fields.area.min', /number/)
      expectIssue(d => (d.fields.area.default = -1), 'fields.area.default', /between min and max/)
      expectIssue(d => (d.fields.budget.min = 1.5), 'fields.budget.min', /int4/)
      expectIssue(d => (d.fields.budget.default = -1), 'fields.budget.default', /between min and max/)
    })

    it('money: an ISO 4217 currency code, integer cents', () => {
      expectIssue(d => (d.fields.budget.currency = 'eur'), 'fields.budget.currency', /ISO 4217/)
      expectIssue(d => (d.fields.budget.default = 10.5), 'fields.budget.default', /int4/)
      expectIssue(d => (d.fields.budget.scale = 2), 'fields.budget', /unknown key "scale" for a money field/)
    })

    it('datetime and json take no type keys', () => {
      expectIssue(d => (d.fields.startsAt.default = 'now'), 'fields.startsAt', /unknown key "default" for a datetime field/)
      expectIssue(d => (d.fields.settings.default = {}), 'fields.settings', /unknown key "default" for a json field/)
    })

    it('enum multiple: a boolean, its default an array of the values', () => {
      expectIssue(d => (d.fields.tags.multiple = 'yes'), 'fields.tags.multiple', /boolean/)
      expectIssue(d => (d.fields.tags.default = 'river'), 'fields.tags.default', /array of: river, road/)
      expectIssue(d => (d.fields.tags.default = ['lake']), 'fields.tags.default', /array of: river, road/)
      expectIssue(d => (d.fields.kind.default = ['other']), 'fields.kind.default', /one of: settlement, other/)
    })

    it('json and multiple enum fields cannot be display, unique or the sort', () => {
      expectIssue(d => (d.display = 'settings'), 'display', /"settings" is a json field/)
      expectIssue(d => (d.display = 'tags'), 'display', /"tags" is a multiple enum/)
      expectIssue(d => (d.unique = [{ fields: ['tags'], message: 'x' }]), 'unique[0].fields', /"tags" is a multiple enum/)
      expectIssue(d => (d.unique = [{ fields: ['settings'], message: 'x' }]), 'unique[0].fields', /"settings" is a json field/)
      expectIssue(d => (d.list.sort = { by: 'settings', order: 'asc' }), 'list.sort.by', /not sortable/)
      expectIssue(d => (d.list.sort = { by: 'tags', order: 'asc' }), 'list.sort.by', /not sortable/)
    })

    it('decimal: scale between 0 and precision', () => {
      expectIssue(d => (d.fields.area.scale = 12), 'fields.area.scale', /between 0 and precision \(10\)/)
      expectIssue(d => (d.fields.area.precision = 0), 'fields.area.precision', /positive integer/)
    })

    it('coordinate: axis is required and lat|lng', () => {
      expectIssue(d => delete d.fields.latitude.axis, 'fields.latitude.axis', /'lat' \| 'lng'/)
    })

    it('enum: non-empty values, safe keys, labels, default among the values', () => {
      expectIssue(d => (d.fields.kind.values = {}), 'fields.kind.values', /at least one value/)
      expectIssue(d => (d.fields.kind.values = ['a', 'b']), 'fields.kind.values', /object of value → label/)
      expectIssue(d => (d.fields.kind.values = { 'a.b': 'A' }), 'fields.kind.values.a.b', /letters, digits/)
      expectIssue(d => (d.fields.kind.values = { a: '' }), 'fields.kind.values.a', /non-empty string/)
      expectIssue(d => (d.fields.kind.default = 'village'), 'fields.kind.default', /one of: settlement, other/)
    })

    it('ref: module required, a self ref optional, unknown module refused', () => {
      expectIssue(d => delete d.fields.territory.module, 'fields.territory.module', /kebab-case/)
      expectIssue(d => (d.fields.territory.module = 'communities'), 'fields.territory.optional', /refers to the module itself: it must be optional/)
      expect(issuesOf(d => (d.fields.parent = { type: 'ref', module: 'communities', label: 'P', optional: true }))).toEqual([])
      expectIssue(d => (d.fields.territory.module = 'regions'), 'fields.territory.module', /unknown module "regions".*model, client and display/)
    })

    it('ref: a hand-written parent needs model, client and display together', () => {
      expectIssue(d => (d.fields.territory = { type: 'ref', module: 'regions', label: 'R', model: 'Region' }), 'fields.territory', /all three of model, client and display/)
    })
  })

  describe('unique', () => {
    it('refuses unknown fields, empty and repeated entries, missing message', () => {
      expectIssue(d => (d.unique = [{ fields: ['code'], message: 'x' }]), 'unique[0].fields', /"code" is not a field/)
      expectIssue(d => (d.unique = [{ fields: [], message: 'x' }]), 'unique[0].fields', /non-empty array/)
      expectIssue(d => (d.unique = [{ fields: ['name', 'name'], message: 'x' }]), 'unique[0].fields', /repeats "name"/)
      expectIssue(d => (d.unique = [{ fields: ['name'] }]), 'unique[0].message', /non-empty string/)
    })
  })

  describe('list', () => {
    it('columns must be fields', () => {
      expectIssue(d => (d.list.columns = ['nope']), 'list.columns', /"nope" is not a field/)
    })

    it('search accepts text fields only', () => {
      expectIssue(d => (d.list.search = ['kind']), 'list.search', /"kind" is a enum field; search accepts text fields only/)
    })

    it('filters accept ref, enum and boolean fields', () => {
      expectIssue(d => (d.list.filters = ['name']), 'list.filters', /"name" is a text field; filters accept ref, enum, boolean, date or datetime fields and createdAt$/)
      expect(issuesOf(d => ((d.fields.active = { type: 'boolean', label: 'Active' }), d.list.filters.push('active')))).toEqual([])
    })

    describe('list.toolbarFilters', () => {
      const list = (over: Record<string, unknown>) => (d: Record<string, any>) => {
        d.fields.active = { type: 'boolean', label: 'Active' }
        d.fields.state = { type: 'enum', label: 'State', values: { open: 'Open', closed: 'Closed' } }
        d.list = { filters: ['state', 'territory', 'kind', 'active', 'foundedOn', 'createdAt'], status: { field: 'state' }, ...over }
      }

      it('accepts ref, enum and boolean fields of list.filters, with list.status or without it', () => {
        expect(issuesOf(list({ toolbarFilters: ['territory', 'kind', 'active'] }))).toEqual([])
        expect(issuesOf(list({ status: undefined, toolbarFilters: ['state'] }))).toEqual([])
        expect(issuesOf(list({ toolbarFilters: [] }))).toEqual([])
      })

      it('refuses a name that is not in list.filters, a date, the status field, a repeated one', () => {
        expectIssue(list({ toolbarFilters: ['name'] }), 'list.toolbarFilters', /"name" is not in list\.filters \(state, territory, kind, active, foundedOn, createdAt\)/)
        expectIssue(list({ filters: ['state'], toolbarFilters: ['kind'] }), 'list.toolbarFilters', /"kind" is not in list\.filters/)
        for (const date of ['foundedOn', 'createdAt']) {
          expectIssue(list({ toolbarFilters: [date] }), 'list.toolbarFilters', new RegExp(`"${date}" is a date range: it stays in the Filters panel`))
        }
        expectIssue(list({ toolbarFilters: ['state'] }), 'list.toolbarFilters', /"state" is list\.status\.field: its buttons are in the toolbar already/)
        expectIssue(list({ toolbarFilters: ['kind', 'kind'] }), 'list.toolbarFilters', /repeats "kind"/)
        expectIssue(list({ toolbarFilters: 'kind' }), 'list.toolbarFilters', /array of names of list\.filters/)
      })
    })

    it('an open enum: the app checks and lists the values', () => {
      const open = () => ({
        validator: { import: "import { IsColor } from '../../../common/is-color'", decorator: '@IsColor()' },
        options: { import: "import { colorOptions } from '@/components/colors'", loader: 'colorOptions' },
      })
      const edit = (change: (o: Record<string, any>, d: Record<string, any>) => void) => (d: Record<string, any>) => {
        const o: Record<string, any> = open()
        d.fields.color = { type: 'enum', label: 'Color', values: { red: 'Red' }, open: o }
        d.list.filters.push('color')
        change(o, d)
      }
      expect(issuesOf(edit(() => {}))).toEqual([])
      expect(issuesOf(edit(o => (o.filterOptions = open().options)))).toEqual([])
      expectIssue(edit((_, d) => (d.fields.color.open = true)), 'fields.color.open', /must be \{ validator, options, filterOptions\? \}/)
      expectIssue(edit(o => (o.loader = 'x')), 'fields.color.open', /unknown key "loader" \(expected one of: validator, options, filterOptions\)/)
      expectIssue(edit(o => delete o.validator), 'fields.color.open.validator', /must be \{ import, decorator \}/)
      expectIssue(edit(o => (o.validator.decorator = 'IsColor()')), 'fields.color.open.validator', /decorator.*start with "@"/)
      expectIssue(edit(o => delete o.options), 'fields.color.open.options', /must be \{ import, loader \}/)
      expectIssue(edit(o => (o.options.loader = ' ')), 'fields.color.open.options', /must be \{ import, loader \}/)
      expectIssue(edit(o => (o.filterOptions = { loader: 'x' })), 'fields.color.open.filterOptions', /must be \{ import, loader \}/)
      expectIssue(edit((o, d) => ((o.filterOptions = open().options), d.list.filters.pop())), 'fields.color.open.filterOptions', /not in list\.filters/)
      // the buttons and their counts are the values of the definition
      expectIssue(edit((_, d) => (d.list.status = { field: 'color' })), 'list.status.field', /"color" is an open enum/)
      // a value of the app is a valid condition; a default is a factory value
      expect(issuesOf(edit((_, d) => (d.unique = [{ fields: ['name'], message: 'Taken', where: { color: 'teal' } }])))).toEqual([])
      expectIssue(edit((_, d) => (d.fields.color.default = 'teal')), 'fields.color.default', /must be one of: red/)
    })

    it('filters accept date and datetime fields and createdAt, whose <param>From and <param>To may not clash', () => {
      expect(issuesOf(d => (d.list.filters = ['territory', 'kind', 'foundedOn', 'startsAt', 'createdAt']))).toEqual([])
      expectIssue(d => (d.list.filters = ['territory', 'kind', 'updatedAt']), 'list.filters', /"updatedAt" is not a field/)
      // an extra filter that takes one of the parameters, or the chip's key
      for (const name of ['createdFrom', 'createdTo', 'created']) {
        expectIssue(d => ((d.list.filters = ['createdAt']), (d.list.extraFilters = { [name]: { label: 'X', type: 'boolean' } })), 'list.filters', new RegExp(`createdAt.*"${name}".*list\\.extraFilters`))
      }
      // another filter
      expectIssue(d => ((d.fields.created = { type: 'date', label: 'X' }), (d.list.filters = ['created', 'createdAt'])), 'list.filters', /"createdAt".*"created".*list\.filters/)
      expectIssue(d => ((d.fields.foundedOnTo = { type: 'enum', label: 'X', values: { a: 'A' } }), (d.list.filters = ['foundedOn', 'foundedOnTo'])), 'list.filters', /"foundedOn".*"foundedOnTo"/)
      // the same names on fields the list does not filter by are free
      expect(issuesOf(d => ((d.fields.createdFrom = { type: 'date', label: 'X' }), d.list.filters.push('createdAt')))).toEqual([])
    })

    it('sort: a scalar field or a timestamp, asc|desc', () => {
      expectIssue(d => (d.list.sort = { by: 'territory', order: 'asc' }), 'list.sort.by', /not sortable/)
      expectIssue(d => (d.list.sort = { by: 'name', order: 'up' }), 'list.sort.order', /'asc' \| 'desc'/)
      expect(issuesOf(d => (d.list.sort = { by: 'createdAt', order: 'desc' }))).toEqual([])
    })
  })

  it('list.rowHref: true needs a detail page', () => {
    expect(issuesOf(d => (d.list.rowHref = true))).toEqual([])
    expectIssue(d => ((d.list.rowHref = true), delete d.detail), 'list.rowHref', /needs detail/)
    expectIssue(d => (d.list.rowHref = '/admin/x'), 'list.rowHref', /must be a boolean/)
  })

  describe('list.extraFilters', () => {
    const extra = (name: string, filter: unknown) => (d: Record<string, any>) => (d.list.extraFilters = { [name]: filter })

    it('accepts a boolean one and one with options', () => {
      expect(
        issuesOf(d => (d.list.extraFilters = { expiring: { label: 'A vencer', type: 'boolean' }, answeredDays: { label: 'Respondida há', options: { '7': '7 dias', '30': '30 dias' } } }))
      ).toEqual([])
    })

    it('refuses a name that is a field, a column, a server column or a parameter the list already has', () => {
      const flag = { label: 'X', type: 'boolean' }
      expectIssue(extra('kind', flag), 'list.extraFilters.kind', /already a field.*list\.filters/)
      expectIssue(extra('territoryId', flag), 'list.extraFilters.territoryId', /column of ref "territory"/)
      expectIssue(d => ((d.server = { fields: [{ name: 'hash', type: 'String' }] }), extra('hash', flag)(d)), 'list.extraFilters.hash', /server column/)
      for (const name of ['page', 'pageSize', 'search', 'sortBy', 'sortOrder', 'create', 'view', 'edit']) {
        expectIssue(extra(name, flag), `list.extraFilters.${name}`, /already a parameter of the list/)
      }
      expectIssue(extra('createdAt', flag), 'list.extraFilters.createdAt', /reserved/)
      expectIssue(extra('due-soon', flag), 'list.extraFilters.due-soon', /camelCase/)
    })

    it('checks the shape: a label, and either type boolean or options', () => {
      expectIssue(d => (d.list.extraFilters = ['expiring']), 'list.extraFilters', /object of name/)
      expectIssue(extra('expiring', { type: 'boolean' }), 'list.extraFilters.expiring.label', /non-empty string/)
      expectIssue(extra('expiring', { label: 'X' }), 'list.extraFilters.expiring', /type: 'boolean' or options/)
      expectIssue(extra('expiring', { label: 'X', type: 'boolean', options: { a: 'A' } }), 'list.extraFilters.expiring', /type: 'boolean' or options/)
      expectIssue(extra('expiring', { label: 'X', type: 'date' }), 'list.extraFilters.expiring', /type: 'boolean' or options/)
      expectIssue(extra('expiring', { label: 'X', type: 'boolean', icon: 'Clock' }), 'list.extraFilters.expiring', /unknown key "icon"/)
      expectIssue(extra('days', { label: 'X', options: {} }), 'list.extraFilters.days.options', /at least one/)
      expectIssue(extra('days', { label: 'X', options: { 'a.b': 'A' } }), 'list.extraFilters.days.options.a.b', /letters, digits/)
      expectIssue(extra('days', { label: 'X', options: { '7': '' } }), 'list.extraFilters.days.options.7', /non-empty string/)
    })
  })

  describe('detail, parent, permissions, menu, own, meta', () => {
    it('detail tabs need unique ids, a label and a numeric order', () => {
      expectIssue(d => d.detail.tabs.push({ id: 'data', label: 'Outra', order: 20 }), 'detail.tabs[1].id', /repeats "data"/)
      expectIssue(d => (d.detail.tabs = [{ id: 'data', order: 10 }]), 'detail.tabs[0].label', /non-empty string/)
      expectIssue(d => (d.detail.tabs = [{ id: 'data', label: 'D', order: '10' }]), 'detail.tabs[0].order', /number/)
      expectIssue(d => (d.detail.tabs = []), 'detail.tabs', /at least one tab/)
    })

    it("detail.layout is 'tabs' or 'rail', and only inside detail", () => {
      expect(issuesOf(d => (d.detail.layout = 'rail'))).toEqual([])
      expect(issuesOf(d => (d.detail.layout = 'tabs'))).toEqual([])
      expectIssue(d => (d.detail.layout = 'portal'), 'detail.layout', /'tabs' \| 'rail'/)
      expectIssue(d => (d.detail.layot = 'rail'), 'detail', /unknown key "layot" \(expected one of: tabs, layout, defaultTab\)/)
      expectIssue(d => (d.layout = 'rail'), 'layout', /unknown key "layout"/)
    })

    it("detail.defaultTab: only with layout 'rail', a non-empty string", () => {
      expect(issuesOf(d => Object.assign(d.detail, { layout: 'rail', defaultTab: 'data' }))).toEqual([])
      expectIssue(d => (d.detail.defaultTab = 'data'), 'detail.defaultTab', /only with layout: 'rail'/)
      expectIssue(d => Object.assign(d.detail, { layout: 'tabs', defaultTab: 'data' }), 'detail.defaultTab', /only with layout: 'rail'/)
      expectIssue(d => Object.assign(d.detail, { layout: 'rail', defaultTab: '' }), 'detail.defaultTab', /must be a tab id/)
    })

    it('parent.field must be a ref field', () => {
      expectIssue(d => (d.parent = { field: 'name' }), 'parent.field', /must name a ref field/)
    })

    it('parent.field must be one of list.filters (the flat API filters by it)', () => {
      expectIssue(d => {
        d.parent = { field: 'territory' }
        d.list.filters = ['kind']
      }, 'parent.field', /add "territory" to list.filters/)
    })

    it('permissions are non-empty strings', () => {
      expectIssue(d => (d.permissions = { read: '' }), 'permissions.read', /non-empty string/)
    })

    it('permissions.extra is an array of { code, description }', () => {
      expectIssue(d => (d.permissions = { extra: 'sales.write' }), 'permissions.extra', /array/)
      expectIssue(d => (d.permissions = { extra: [{ code: '' }] }), 'permissions.extra[0]', /code, description/)
    })

    it('menu keys are typed', () => {
      expectIssue(d => (d.menu = { icon: 3 }), 'menu.icon', /non-empty string/)
      expectIssue(d => (d.menu = { order: 'first' }), 'menu.order', /number/)
      expectIssue(d => (d.menu = { entry: 'no' }), 'menu.entry', /boolean/)
      expect(issuesOf(d => (d.menu = { icon: 'Home', entry: false }))).toEqual([])
    })

    it('color is a color preset of the dialog headers', () => {
      expectIssue(d => (d.color = 'crimson'), 'color', /one of: blue, indigo/)
    })

    it('view.stats: up to 4 fields with a single value each', () => {
      expectIssue(d => (d.view = { stats: ['nope'] }), 'view.stats', /"nope" is not a field/)
      expectIssue(d => (d.view = { stats: ['settings'] }), 'view.stats', /"settings" is a json field/)
      expectIssue(d => (d.view = { stats: ['tags'] }), 'view.stats', /"tags" is a multiple enum/)
      expectIssue(d => (d.view = { stats: ['startsAt'] }), 'view.stats', /"startsAt" is a datetime field/)
      expectIssue(d => (d.view = { stats: ['name', 'kind', 'area', 'budget', 'families'] }), 'view.stats', /at most 4/)
      expectIssue(d => (d.view = { cards: [] }), 'view', /unknown key "cards"/)
    })

    it('own is a list of file names', () => {
      expectIssue(d => (d.own = 'page.tsx'), 'own', /array of file names/)
    })

    describe('list.status', () => {
      const status = (over: Obj = {}) => (d: Obj) => {
        Object.assign(d.fields as Obj, { state: { type: 'enum', label: 'S', values: { a: 'A', b: 'B', c: 'C' } } })
        d.list = { filters: ['state'], status: { field: 'state', ...over } }
      }
      it('accepts groups, a default, more and tones', () => {
        expect(issuesOf(status({ groups: { open: { label: 'Open', values: ['a', 'b'] } }, default: 'open', more: ['c'], tones: { open: 'purple', c: 'neutral' } }))).toEqual([])
      })
      it('allLabel names the button of every row', () => {
        expect(issuesOf(status({ allLabel: 'Every state' }))).toEqual([])
        expectIssue(status({ allLabel: ' ' }), 'list.status.allLabel', /non-empty string/)
      })
      it('refuses a field that is not a single enum of list.filters', () => {
        expectIssue(status({ field: 'name' }), 'list.status.field', /single \(not multiple\) enum/)
        expectIssue((d) => {
          status()(d)
          d.list = { status: { field: 'state' } }
        }, 'list.status.field', /add "state" to list.filters/)
      })
      it('refuses a group id that is an enum value or "all", an unknown or repeated value', () => {
        expectIssue(status({ groups: { a: { label: 'A', values: ['b'] } } }), 'list.status.groups.a', /not "all" nor a value/)
        expectIssue(status({ groups: { all: { label: 'A', values: ['b'] } } }), 'list.status.groups.all', /not "all"/)
        expectIssue(status({ groups: { g: { label: 'G', values: ['zzz'] } } }), 'list.status.groups.g.values', /not a value of state/)
        expectIssue(status({ groups: { g: { label: 'G', values: ['a'] }, h: { label: 'H', values: ['a'] } } }), 'list.status.groups.h.values', /already in another group/)
      })
      it('refuses a default or more outside the buttons, and a bad tone', () => {
        expectIssue(status({ default: 'zzz' }), 'list.status.default', /group id or a value/)
        expectIssue(status({ more: ['c'], default: 'c' }), 'list.status.default', /group id or a value/)
        expectIssue(status({ groups: { g: { label: 'G', values: ['a'] } }, more: ['a'] }), 'list.status.more', /in a group/)
        expectIssue(status({ tones: { a: 'pink' } }), 'list.status.tones.a', /one of: neutral/)
      })

      describe('on a boolean', () => {
        const flag = (over: Obj = {}) => (d: Obj) => {
          Object.assign(d.fields as Obj, { active: { type: 'boolean', label: 'Active', default: true } })
          d.list = { filters: ['active'], status: { field: 'active', labels: { true: 'Active', false: 'Inactive' }, ...over } }
        }
        it('accepts labels for true and false, a default and tones', () => {
          expect(issuesOf(flag({ default: 'true', tones: { true: 'success', false: 'neutral' } }))).toEqual([])
        })
        it('needs both labels, and labels only on a boolean', () => {
          expectIssue(flag({ labels: undefined }), 'list.status.labels', /\{ true: label, false: label \}/)
          expectIssue(flag({ labels: { true: 'Active' } }), 'list.status.labels', /\{ true: label, false: label \}/)
          expectIssue(status({ labels: { true: 'A', false: 'B' } }), 'list.status.labels', /only for a boolean/)
        })
        it('has no groups nor more, and its values are true and false', () => {
          expectIssue(flag({ groups: { g: { label: 'G', values: ['true'] } } }), 'list.status.groups', /boolean/)
          expectIssue(flag({ more: ['false'] }), 'list.status.more', /boolean/)
          expectIssue(flag({ default: 'yes' }), 'list.status.default', /group id or a value/)
          expectIssue(flag({ tones: { yes: 'success' } }), 'list.status.tones', /neither a group id nor a value/)
        })
        it('without list.status it is a filter as any other', () => {
          expect(
            issuesOf((d) => {
              flag()(d)
              d.list = { filters: ['active'] }
            })
          ).toEqual([])
        })
      })
    })

    describe('list.reorder', () => {
      // the base unique names territory and name: neither is the position
      const reorder = (over: Obj = {}) => (d: Obj) => {
        Object.assign(d.fields as Obj, { position: { type: 'int', label: 'Ordem' } })
        ;(d.list as Obj).reorder = { field: 'position', ...over }
      }
      it('accepts a required int field, and a required ref of list.filters as within', () => {
        expect(issuesOf(reorder())).toEqual([])
        expect(issuesOf(reorder({ within: 'territory' }))).toEqual([])
      })
      it('refuses unknown keys, a field that is not a required int', () => {
        expectIssue(reorder({ by: 'x' }), 'list.reorder', /unknown key "by"/)
        expectIssue(reorder({ field: 'name' }), 'list.reorder.field', /"name" is a text field; the position is an int field/)
        expectIssue(reorder({ field: 'nope' }), 'list.reorder.field', /"nope" is not a field/)
        expectIssue((d) => {
          reorder()(d)
          ;(d.fields as Obj).position = { type: 'int', label: 'Ordem', optional: true }
        }, 'list.reorder.field', /must be required/)
      })
      it('refuses a within that is not a required ref of list.filters', () => {
        expectIssue(reorder({ within: 'kind' }), 'list.reorder.within', /"kind" is a enum field; within names a ref/)
        expectIssue((d) => {
          reorder({ within: 'territory' })(d)
          ;(d.list as Obj).filters = ['kind']
        }, 'list.reorder.within', /add "territory" to list.filters/)
        expectIssue((d) => {
          reorder({ within: 'origin' })(d)
          ;(d.fields as Obj).origin = { type: 'ref', module: 'territories', label: 'Origem', optional: true }
          ;(d.list as Obj).filters = ['territory', 'kind', 'origin']
        }, 'list.reorder.within', /must be required/)
      })
      it('refuses a position the API cannot write freely: in a unique, a form section, a readOnly or insertOnly module', () => {
        expectIssue((d) => {
          reorder()(d)
          d.unique = [{ fields: ['territory', 'position'], message: 'x' }]
        }, 'list.reorder.field', /in unique\[0\]/)
        expectIssue((d) => {
          reorder()(d)
          d.form = { sections: [{ label: 'A', fields: Object.keys(d.fields as Obj) }] }
        }, 'form.sections[0].fields', /"position" is out of the form \(list\.reorder\.field: the server writes the position\)/)
        // out of the form: no section has to list it
        expect(issuesOf((d) => {
          reorder()(d)
          d.form = { sections: [{ label: 'A', fields: Object.keys(d.fields as Obj).filter((n) => n !== 'position') }] }
        })).toEqual([])
        expectIssue((d) => {
          reorder()(d)
          d.readOnly = true
        }, 'list.reorder', /readOnly/)
        expectIssue((d) => {
          reorder()(d)
          d.insertOnly = true
        }, 'list.reorder', /insertOnly/)
      })
      it('an int position can be neither searched nor a filter (the existing rules refuse it)', () => {
        expectIssue((d) => {
          reorder()(d)
          ;(d.list as Obj).search = ['position']
        }, 'list.search', /search accepts text fields only/)
        expectIssue((d) => {
          reorder()(d)
          ;(d.list as Obj).filters = ['territory', 'position']
        }, 'list.filters', /filters accept ref, enum, boolean/)
      })
    })

    it('list.empty: a title, an optional description and icon', () => {
      const empty = (value: unknown) => (d: Record<string, any>) => Object.assign(d.list, { empty: value })
      expect(issuesOf(empty({ title: 'No community yet' }))).toEqual([])
      expect(issuesOf(empty({ title: 'No community yet', description: 'They show up here.', icon: 'Inbox' }))).toEqual([])
      expectIssue(empty('none'), 'list.empty', /must be \{ title, description\?, icon\? \}/)
      expectIssue(empty({ description: 'x' }), 'list.empty.title', /non-empty string/)
      expectIssue(empty({ title: 'x', description: ' ' }), 'list.empty.description', /non-empty string/)
      expectIssue(empty({ title: 'x', icon: '' }), 'list.empty.icon', /non-empty string/)
      expectIssue(empty({ title: 'x', color: 'red' }), 'list.empty', /unknown key "color"/)
    })

    it('list.footer: a text, with list.reorder too', () => {
      const footer = (value: unknown) => (d: Record<string, any>) => Object.assign(d.list, { footer: value })
      expect(issuesOf(footer('Amounts include taxes'))).toEqual([])
      expectIssue(footer(' '), 'list.footer', /non-empty string/)
      expect(issuesOf(d => Object.assign(d.list, { footer: 'x', reorder: { field: 'position' } })).filter(i => i.path === 'list.footer')).toEqual([])
    })

    it('description is a non-empty string', () => {
      expect(issuesOf(d => Object.assign(d, { description: 'Rows of the day' }))).toEqual([])
      expectIssue(d => Object.assign(d, { description: ' ' }), 'description', /non-empty string/)
    })

    it('readOnly is a boolean and cannot be combined with insertOnly', () => {
      expect(issuesOf(d => Object.assign(d, { readOnly: true }))).toEqual([])
      expectIssue(d => (d.readOnly = 'yes'), 'readOnly', /boolean/)
      expectIssue(d => Object.assign(d, { readOnly: true, insertOnly: true }), 'readOnly', /cannot be combined with insertOnly/)
    })

    it('insertOnly is a boolean; spec is { body?, change?, remove? } of expression sources', () => {
      expect(issuesOf(d => Object.assign(d, { insertOnly: true, spec: { body: '{ day: 3 }', change: '{ name: `n-${uniq()}` }' } }))).toEqual([])
      expectIssue(d => (d.insertOnly = 'yes'), 'insertOnly', /boolean/)
      expectIssue(d => (d.spec = '{}'), 'spec', /\{ body\?, change\?, together\?, remove\? \}/)
      expectIssue(d => (d.spec = { together: [['nope']] }), 'spec.together[0]', /"nope" is not a field/)
      expectIssue(d => (d.spec = { bodies: '{}' }), 'spec', /unknown key "bodies"/)
      expectIssue(d => (d.spec = { body: ' ' }), 'spec.body', /JS expression/)
      expectIssue(d => (d.spec = { change: 1 }), 'spec.change', /JS expression/)
      expect(issuesOf(d => Object.assign(d, { spec: { remove: 'api.prisma.project.deleteMany({ where: { id } })' } }))).toEqual([])
      expectIssue(d => (d.spec = { remove: '' }), 'spec.remove', /JS expression/)
    })

    describe('form', () => {
      const formFields = ['territory', 'name', 'kind', 'state', 'foundedOn', 'active', 'families', 'area', 'startsAt', 'settings', 'tags', 'budget', 'latitude', 'longitude']
      const sections = () => [
        { label: 'Identificação', description: 'Como aparece nas listas', icon: 'IdCard', fields: formFields.slice(0, 4) },
        { label: 'Detalhes', fields: formFields.slice(4) },
      ]
      const form = (value: unknown) => (d: Record<string, any>) => Object.assign(d, { form: value })

      it('accepts titled sections that place every form field once, and tabs', () => {
        expect(issuesOf(form({ sections: sections() }))).toEqual([])
        expect(issuesOf(form({ sections: sections(), tabs: true }))).toEqual([])
        expect(issuesOf(form({ sections: sections().map((s, i) => ({ ...s, column: i + 1 })) }))).toEqual([])
        // a field hidden from the form is in no section
        expect(
          issuesOf(d => {
            d.fields.settings.hidden = ['form']
            d.form = { sections: [{ label: 'Tudo', fields: formFields.filter(f => f !== 'settings') }] }
          }),
        ).toEqual([])
      })

      it('refuses a form field missing from every section, naming it', () => {
        expectIssue(form({ sections: [{ label: 'Um', fields: formFields.slice(0, 4) }] }), 'form.sections', /misses "foundedOn", "active".*every form field goes in one section/)
      })

      it('refuses a field in two sections, a field hidden from the form and an unknown name', () => {
        const twice = sections()
        twice[1].fields.push('name')
        expectIssue(form({ sections: twice }), 'form.sections[1].fields', /"name" is already in form\.sections\[0\]/)
        expectIssue(
          d => {
            d.fields.settings.hidden = ['form']
            d.form = { sections: sections() }
          },
          'form.sections[1].fields',
          /"settings" is hidden from the form/,
        )
        const unknown = sections()
        unknown[0].fields.push('nope')
        expectIssue(form({ sections: unknown }), 'form.sections[0].fields', /"nope" is not a field/)
      })

      it('checks the shape: label, description, icon, fields, tabs', () => {
        expectIssue(form('x'), 'form', /must be \{ sections\?, tabs\? \}/)
        expectIssue(form({ layout: 'grid' }), 'form', /unknown key "layout"/)
        expectIssue(form({ sections: [] }), 'form.sections', /at least one section/)
        expectIssue(form({ sections: [{ fields: formFields }] }), 'form.sections[0].label', /non-empty string/)
        expectIssue(form({ sections: [{ label: 'x', description: ' ', fields: formFields }] }), 'form.sections[0].description', /non-empty string/)
        expectIssue(form({ sections: [{ label: 'x', icon: '', fields: formFields }] }), 'form.sections[0].icon', /non-empty string/)
        expectIssue(form({ sections: [{ label: 'x', fields: [] }] }), 'form.sections[0].fields', /non-empty array/)
        expectIssue(form({ sections: [{ label: 'x', title: 'y', fields: formFields }] }), 'form.sections[0]', /unknown key "title"/)
        expectIssue(form({ sections: [{ label: 'x', column: 3, fields: formFields }] }), 'form.sections[0].column', /must be 1 .* or 2/)
        expectIssue(form({ sections: sections().map(s => ({ ...s, column: 1 })), tabs: true }), 'form.tabs', /column/)
        expectIssue(form({ sections: sections(), tabs: 'yes' }), 'form.tabs', /boolean/)
        expectIssue(form({ tabs: true }), 'form.tabs', /two or more form\.sections/)
      })

      it('a readOnly module has no form', () => {
        expectIssue(d => Object.assign(d, { readOnly: true, form: { sections: sections() } }), 'form', /readOnly module has no form/)
      })
    })

    it('placeholder: a non-empty string, not on a boolean', () => {
      expect(issuesOf(d => (d.fields.state.placeholder = 'RN'))).toEqual([])
      expect(issuesOf(d => (d.fields.territory.placeholder = 'Escolha'))).toEqual([])
      expectIssue(d => (d.fields.state.placeholder = ' '), 'fields.state.placeholder', /non-empty string/)
      expectIssue(d => (d.fields.active.placeholder = 'x'), 'fields.active', /unknown key "placeholder" for a boolean field/)
    })

    it('meta is an object (its keys are the presets’ to validate)', () => {
      expectIssue(d => (d.meta = 'tenant'), 'meta', /must be an object/)
    })
  })

  describe('server, index, unique.where, several parents, a ref as display', () => {
    it('server.fields: Prisma rows the API never exposes, names free of the fields and their columns', () => {
      expect(issuesOf(d => (d.server = { fields: [{ name: 'nameHash', type: 'String', attributes: '@db.Char(64)' }] }))).toEqual([])
      expectIssue(d => (d.server = [{ name: 'x', type: 'String' }]), 'server', /\{ fields: \[\{ name, type, attributes\? \}\] \}/)
      expectIssue(d => (d.server = { fields: [{ name: 'name', type: 'String' }] }), 'server.fields[0].name', /"name" is already a field/)
      expectIssue(d => (d.server = { fields: [{ name: 'territoryId', type: 'String' }] }), 'server.fields[0].name', /column of ref "territory"/)
      expectIssue(d => (d.server = { fields: [{ name: 'createdAt', type: 'DateTime' }] }), 'server.fields[0].name', /reserved/)
      expectIssue(d => (d.server = { fields: [{ name: 'Hash', type: 'String' }] }), 'server.fields[0].name', /camelCase/)
      expectIssue(d => (d.server = { fields: [{ name: 'hash', type: '' }] }), 'server.fields[0].type', /Prisma type/)
      expectIssue(d => (d.server = { fields: [{ name: 'hash', type: 'String', label: 'x' }] }), 'server.fields[0]', /unknown key "label"/)
    })

    it('index: lists of fields, server columns or timestamps', () => {
      expect(issuesOf(d => {
        d.server = { fields: [{ name: 'nameHash', type: 'String' }] }
        d.index = [['kind', 'createdAt'], ['nameHash'], ['territory', 'kind']]
      })).toEqual([])
      expectIssue(d => (d.index = ['kind']), 'index[0]', /array of field names/)
      expectIssue(d => (d.index = [[]]), 'index[0]', /non-empty/)
      expectIssue(d => (d.index = [['nope']]), 'index[0]', /"nope" is not a field/)
    })

    it('unique: server columns allowed; where maps fields to values', () => {
      expect(issuesOf(d => {
        d.server = { fields: [{ name: 'nameHash', type: 'String' }] }
        d.unique = [{ fields: ['territory', 'nameHash'], message: 'x', where: { kind: 'other', active: true, foundedOn: null } }]
      })).toEqual([])
      expectIssue(d => (d.unique[0].where = { nope: 1 }), 'unique[0].where', /"nope" is not a field/)
      expectIssue(d => (d.unique[0].where = { kind: 'village' }), 'unique[0].where.kind', /one of: settlement, other/)
      expectIssue(d => (d.unique[0].where = { kind: ['a'] }), 'unique[0].where.kind', /string, number, boolean or null/)
      expectIssue(d => (d.unique[0].where = {}), 'unique[0].where', /at least one/)
    })

    it('parent: an array of parents, each a ref in list.filters, no field twice', () => {
      const two = (d: Record<string, any>) => {
        d.fields.origin = { type: 'ref', module: 'territories', label: 'O' }
        d.list.filters = ['territory', 'origin']
      }
      expect(issuesOf(d => {
        two(d)
        d.parent = [{ field: 'territory', tab: { label: 'A', order: 1 } }, { field: 'origin', standalone: false }]
      })).toEqual([])
      expectIssue(d => {
        two(d)
        d.parent = [{ field: 'territory' }, { field: 'name' }]
      }, 'parent[1].field', /must name a ref field/)
      expectIssue(d => {
        two(d)
        d.parent = [{ field: 'territory' }, { field: 'territory' }]
      }, 'parent[1].field', /repeats "territory"/)
      expectIssue(d => (d.parent = []), 'parent', /at least one/)
    })

    it('a json field or a multiple enum is never in an index or a where', () => {
      expectIssue(d => (d.index = [['tags']]), 'index[0]', /"tags" is a multiple enum/)
      expectIssue(d => (d.index = [['settings', 'kind']]), 'index[0]', /"settings" is a json field/)
      expectIssue(d => (d.unique[0].where = { tags: 'river' }), 'unique[0].where', /"tags" is a multiple enum/)
    })

    it('display: a required ref names the row with its parent', () => {
      expect(issuesOf(d => (d.display = 'territory'))).toEqual([])
      expectIssue(d => {
        d.display = 'territory'
        d.fields.territory.optional = true
      }, 'display', /must be required/)
    })
  })

  it('reports every issue at once, not only the first', () => {
    const issues = issuesOf(d => {
      d.name = 'Bad Name'
      d.fields.name.type = 'nope'
      d.list.filters = ['name']
    })
    expect(issues.map(i => i.path)).toEqual(expect.arrayContaining(['name', 'fields.name.type', 'list.filters']))
  })
})

describe('assertValidModule', () => {
  it('returns the definition when it is valid', () => {
    const d = base()
    expect(assertValidModule(d, { ...opts, file: 'telamonjs/modules/communities.ts' })).toBe(d)
  })

  it('throws one error naming the file and every key', () => {
    const d = base()
    d.model = 'community'
    ;(d.fields as Record<string, unknown>).id = { type: 'text', label: 'Id' }
    expect(() => assertValidModule(d, { ...opts, file: 'telamonjs/modules/communities.ts' })).toThrow(
      /telamonjs\/modules\/communities\.ts: invalid module definition \(2 issues\)\n {2}- model: .*PascalCase.*\n {2}- fields\.id: .*reserved/,
    )
  })
})
