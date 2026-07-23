import { Controller, Post, Body } from '@nestjs/common';
import { PipelineService } from './pipeline.service';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('api/pipeline')
export class PipelineController {
  constructor(private readonly pipelineService: PipelineService) {}

  @Post('run')
  async runPipeline(@CurrentUser() user: { userId: number }) {
    return this.pipelineService.run(user.userId);
  }
}
