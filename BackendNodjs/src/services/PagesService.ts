import { AppDataSource } from '../config/data-source.js';
import { Pages} from '../entities/Pages.js';
import { CreatePageDTO } from '../dtos/CreatePageDTO.js';
import { AppError } from '../errors/AppError.js';

export class PageService {
  private pageRepository = AppDataSource.getRepository(Pages);

  async getAllPages(): Promise<Pages[]> {
    return await this.pageRepository.find();
  }

  async getPageById(id: string): Promise<Pages> {
    const page = await this.pageRepository.findOne({ where: { id } });
    if (!page) {
      throw new AppError('Página/Dominio no encontrado', 404);
    }
    return page;
  }

  async findOrCreateDomain(dto: CreatePageDTO): Promise<Pages> {
    const existingPage = await this.pageRepository.findOne({
      where: { domain: dto.domain.toLowerCase() },
    });

    if (existingPage) {
      return existingPage;
    }

    const newPage = this.pageRepository.create({
      domain: dto.domain.toLowerCase(),
    });

    return await this.pageRepository.save(newPage);
  }

  async DeleteDomainById(id: string): Promise<Pages> {
    const existingPage = await this.pageRepository.findOne({
      where: { id },
    });

    if (!existingPage) {
      throw new AppError('Página/Dominio no encontrado', 404);
    }

    await this.pageRepository.remove(existingPage);
    return existingPage;
  }
}
  
