import {
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  Settings,
  SettingsDocument,
} from './schemas/settings.schema';

import { UpdateSettingsDto } from './dto/update-settings.dto';
import { UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(Settings.name)
    private readonly settingsModel: Model<SettingsDocument>,
  ) {}

  private ensureAdmin(actor: UserDocument): void {
    if (actor.role !== 'ADMIN_OWNER') {
      throw new ForbiddenException(
        'Only Admin/Owner can modify global settings.',
      );
    }
  }

  async getSettings(): Promise<SettingsDocument> {
    let settings = await this.settingsModel.findOne({
      key: 'global',
    });

    if (!settings) {
      settings = await this.settingsModel.create({
        key: 'global',
        company: {
          name: 'MOVEERA',
          email: '',
          phone: '',
          website: '',
          address: '',
          logo: '',
        },
        pricing: {
          currency: 'BDT',
          quotationValidityDays: 30,
          defaultShippingCharge: 0,
          defaultDiscountPercentage: 0,
          defaultTaxPercentage: 0,
        },
        allowStaffShipmentStatusUpdates: true,
        requireShipmentStatusNoteForExceptions: true,
        internalOperationalNotice: '',
      });
    }

    return settings;
  }

  async updateSettings(
    data: UpdateSettingsDto,
    actor: UserDocument,
  ): Promise<SettingsDocument> {
    this.ensureAdmin(actor);

    const settings = await this.getSettings();

    if (data.company) {
      for (const [key, value] of Object.entries(data.company)) {
        if (value !== undefined) {
          settings.set(`company.${key}`, value);
        }
      }
    }

    if (data.pricing) {
      for (const [key, value] of Object.entries(data.pricing)) {
        if (value !== undefined) {
          settings.set(`pricing.${key}`, value);
        }
      }
    }

    if (data.allowStaffShipmentStatusUpdates !== undefined) {
      settings.allowStaffShipmentStatusUpdates =
        data.allowStaffShipmentStatusUpdates;
    }

    if (
      data.requireShipmentStatusNoteForExceptions !== undefined
    ) {
      settings.requireShipmentStatusNoteForExceptions =
        data.requireShipmentStatusNoteForExceptions;
    }

    if (data.internalOperationalNotice !== undefined) {
      settings.internalOperationalNotice =
        data.internalOperationalNotice;
    }

    settings.updatedBy = actor._id;

    await settings.save();

    return settings.populate({
      path: 'updatedBy',
      select: 'name email role',
    });
  }
}
