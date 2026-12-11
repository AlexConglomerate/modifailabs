import { api } from '../../api'
import { dialogDto } from '../_validation/fields'

export const dialogRouter = {
  dialogList: api
    .output(dialogDto.dialogList)
    .handler(({ context }) => context.injector.resolve('GetDialogsUseCase').execute()),
  dialogGet: api
    .input(dialogDto.dialogGetInput)
    .output(dialogDto.dialogGet)
    .handler(({ context, input }) => context.injector.resolve('GetDialogUseCase').execute(input)),
}
