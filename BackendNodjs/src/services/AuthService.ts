import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/data-source.js';
import { User } from '../entities/User.js';
import { LoginDTO } from '../dtos/LoginUserDTO.js';
import { AppError } from '../errors/AppError.js';

export class AuthService {
  private userRepository = AppDataSource.getRepository(User);

  async login(dto: LoginDTO): Promise<{ token: string; user: Partial<User> }> {
    // 1. Buscar usuario incluyendo la contraseña oculta
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email: dto.email })
      .getOne();

    if (!user) {
      throw new AppError('Credenciales incorrectas (usuario no encontrado)', 401);
    }

    // 2. Comparar la contraseña en texto plano con el Hash guardado
    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new AppError('Credenciales incorrectas (contraseña inválida)', 401);
    }

    // 3. Generar el Token JWT
    const jwtSecret = process.env.JWT_SECRET || 'mi_clave_secreta_super_segura';
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        role: user.role 
      },
      jwtSecret,
      { expiresIn: '8h' } // El token expira en 8 horas
    );

    // 4. Retornar el token y los datos del usuario (excluyendo el hash)
    const { password, ...userWithoutPassword } = user;
    return {
      token,
      user: userWithoutPassword,
    };
  }
}