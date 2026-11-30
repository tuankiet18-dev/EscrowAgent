import { presetPost } from '../../../../../lib/preset-actions/http';
import { photoPost } from '../../../../../lib/preset-actions/live-uploads';
import { withLockedPresetDeal } from '../../../../../lib/service';

export const maxDuration = 60;
export const POST = photoPost('evidence', presetPost('evidence', withLockedPresetDeal));
