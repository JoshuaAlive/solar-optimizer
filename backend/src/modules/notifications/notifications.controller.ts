import {
  Controller,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Body,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('api/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async getNotifications(@CurrentUser() user: { userId: number }) {
    const notifications = await this.notificationsService.findByUserId(user.userId);
    return { data: notifications };
  }

  @Patch(':id/read')
  async markAsRead(
    @CurrentUser() user: { userId: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.notificationsService.markAsRead(id, user.userId);
    return { data: null };
  }
}
