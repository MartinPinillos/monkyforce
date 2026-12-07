import { ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

export function traducirErrorMaestro(error: unknown): never {
  if (error instanceof QueryFailedError) {
    const numero = (error.driverError as { errorNum?: number }).errorNum;
    if (numero === 1)
      throw new ConflictException('El nombre o la asociación ya existe');
    if (numero === 2291 || numero === 2292) {
      throw new ConflictException(
        'La operación entra en conflicto con registros relacionados',
      );
    }
  }
  throw error;
}
