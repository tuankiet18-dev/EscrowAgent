import { presetPost } from '../../../../../lib/preset-actions/http';
import { withLockedPresetDeal } from '../../../../../lib/service';

export const POST = presetPost('evidence', withLockedPresetDeal);
