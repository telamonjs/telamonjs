import { Transform } from 'class-transformer'
import { IsArray, IsEmail, IsOptional, IsString, MinLength } from 'class-validator'
import { MIN_PASSWORD_LENGTH } from '{{scope}}/shared/domain/password-policy'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class CreateInvitationDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email!: string

  @IsOptional()
  @Transform(trim)
  @IsString()
  name?: string | null

  /** Role ids the user gets on accepting — each must exist */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roleIds?: string[] = []
}

export class AcceptInvitationDto {
  @IsString()
  @MinLength(1)
  token!: string

  @Transform(trim)
  @IsString()
  @MinLength(1)
  name!: string

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  password!: string
}
