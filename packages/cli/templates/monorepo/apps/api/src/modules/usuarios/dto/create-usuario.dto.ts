import { Transform } from 'class-transformer'
import { IsArray, IsBoolean, IsEmail, IsOptional, IsString, MinLength } from 'class-validator'
import { MIN_PASSWORD_LENGTH } from '{{scope}}/shared/domain/password-policy'

export class CreateUsuarioDto {
  @IsString()
  name!: string

  // Stored as the sign-in looks it up: `A@x.com` and `a@x.com` are one account
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email!: string

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  password!: string

  /** Role ids — the user holds the union of their permissions */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roleIds?: string[] = []

  @IsOptional()
  @IsBoolean()
  active?: boolean = true
}
