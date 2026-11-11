import { IsNotEmpty, IsString, Length } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Введите логин или email' })
  identifier: string;

  @IsString()
  @IsNotEmpty({ message: 'Введите пароль' })
  @Length(6, 30, { message: 'Пароль должен быть от 6 до 30 символов' })
  password: string;
}
