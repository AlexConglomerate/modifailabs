import { api } from '../../api'
import { managerDto } from '../_validation/fields'

export const managerRouter = {
  managerList: api
    .output(managerDto.managerList)
    .handler(({ context }) => context.injector.resolve('GetManagerItemsUseCase').execute()),
}
