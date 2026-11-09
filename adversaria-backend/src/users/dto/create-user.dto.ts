import { IsString, IsNotEmpty, Length, IsEmail } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @Length(3, 30, { message: 'Логин должен быть от 3 до 30 символов' })
  login: string;

  @IsEmail()
  email: string;

  @IsString()
  @Length(6, 30, { message: 'Пароль должен быть от 6 до 30 символов' })
  password: string;
}
