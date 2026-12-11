import { api } from '../../api'
import { leadDto } from '../_validation/fields'

export const leadRouter = {
  leadList: api
    .output(leadDto.leadList)
    .handler(({ context }) => context.injector.resolve('GetLeadsUseCase').execute()),
}
