import { AppDataSource } from '../config/data-source.js';
import { User } from '../entities/User.js';
import { CreateUserDTO } from '../dtos/CreateUserDTO.js';
import { UpdateUserDTO } from '../dtos/UpdateUserDTO.js';
import bcrypt from 'bcrypt';
import { AppError } from '../errors/AppError.js';

export class UserService {
  // Obtenemos el repositorio de TypeORM mapeado para la entidad User
  private userRepository = AppDataSource.getRepository(User);

  /**
   * Busca todos los usuarios activos
   */
  public async findAll(): Promise<User[]> {
    return await this.userRepository.find({
      where: { isActive: true },
      order: { createdAt: 'DESC' }
    });
  }

  /**
   * Busca un usuario por su ID (UUID)
   */
  public async findById(id: string): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      throw new AppError(`Usuario con ID ${id} no encontrado.`, 404);
    }
    return user;
  }

  /**
   * Registra un nuevo usuario en SQL Server validando correos duplicados
   */
  public async createUser(userData: CreateUserDTO): Promise<User> {
    // 1. Verificar si el correo ya está registrado
    const existingUser = await this.userRepository.findOneBy({ email: userData.email });
    if (existingUser) {
      throw new AppError(`El correo electrónico ${userData.email} ya se encuentra registrado.`, 409);
    }

    // 2. Instanciar la entidad con los datos entrantes
    const newUser = this.userRepository.create(userData);

    // NOTA DE SEGURIDAD: Aquí se debería encriptar la contraseña usando bcrypt
    const hashedPassword = await bcrypt.hash(newUser.password, 10);
    newUser.password = hashedPassword;

    // 3. Guardar en SQL Server
    return await this.userRepository.save(newUser);
  }

  /**
   * Modifica un usuario existente
   */
  public async updateUser(id: string, userData: UpdateUserDTO): Promise<User | null> {
    const user = await this.findById(id);
    if (!user) {
      throw new AppError(`Usuario con ID ${id} no encontrado.`, 404);
    }

    // Fusionar cambios sobre la entidad recuperada
    this.userRepository.merge(user, userData);

    return await this.userRepository.save(user);
  }

  /**
   * Desactivación lógica (Soft Delete)
   */
  public async softDeleteUser(id: string): Promise<boolean> {
    const user = await this.findById(id);
    if (!user) {
      throw new AppError(`Usuario con ID ${id} no encontrado.`, 404);
    }

    user.isActive = false; // Marcamos como inactivo en lugar de borrar la fila físicamente
    await this.userRepository.save(user);
    return true;
  }
}