import { IsArray, IsBoolean, IsEmail, IsOptional, IsString, MinLength } from 'class-validator'
import { MIN_PASSWORD_LENGTH } from '{{scope}}/shared/domain/password-policy'

export class UpdateUsuarioDto {
  @IsOptional()
  @IsString()
  name?: string

  @IsOptional()
  @IsEmail()
  email?: string

  @IsOptional()
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  password?: string

  /** Replaces the user's roles; their token goes stale (accessChangedAt) */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roleIds?: string[]

  /** false ends every open session (sessionsRevokedAt) */
  @IsOptional()
  @IsBoolean()
  active?: boolean
}
